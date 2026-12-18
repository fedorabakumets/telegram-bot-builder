"""@fileoverview Изоляция, восстановление и подпись запросов в исполняемых узлах агента."""
import hashlib
import hmac
import json
import os
from pathlib import Path
import sys
import textwrap
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from cryptography.fernet import Fernet
from aiohttp import web

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import graph
import storage_flow


class StorageTests(unittest.IsolatedAsyncioTestCase):
    """Проверяет узлы с тестовыми секретами и локальным обменом без внешних запросов."""

    def setUp(self):
        """Изолирует переменные окружения, граф и память между тестами."""
        graph.reset()
        storage_flow.register()
        self.addCleanup(graph.reset)
        env = patch.dict(os.environ, {"BOT_BUILDER_URL": "http://127.0.0.1:8000/mcp"}, clear=True)
        env.start()
        self.addCleanup(env.stop)
        self.s = {"chat_id": 42, "history": [], "servers": [], "settings": {}}

    async def step(self, node, uid=42, data=None):
        """Запускает фактическое тело ноды в асинхронном окружении конструктора."""
        source = graph._nodes["storage_" + node]["data"]["code"]
        ns = dict(dp=SimpleNamespace(workflow_data={"agent_sessions": {uid: self.s}}), user_id=uid,
                  user_data=data or {}, callback_query=SimpleNamespace(from_user=SimpleNamespace(id=uid, first_name="Тест")))
        exec("async def run():\n" + textwrap.indent(source, "    ") + "\n    return locals()", ns)
        result = await ns["run"]()
        return {k: v for k, v in result.items() if not k.startswith("_")}

    @staticmethod
    def rows(saved):
        """Моделирует возврат строк таблицы текущего владельца."""
        return {"agent_saved_" + key: [{"telegram_id": "42", "payload": saved["agent_blob_" + key]}]
                for key in ("state", "history")}

    async def test_restart(self):
        """Настройки, авторизация и история восстанавливаются только у владельца."""
        os.environ["AGENT_STORAGE_KEY"] = Fernet.generate_key().decode()
        self.s.update(text="/token mcp_test_fixture", model="vendor/model", project_id=35)
        await self.step("token")
        self.s.update(history=[{"role": "user", "content": "Скрыть mcp_test_fixture"}], project_id=35)
        self.s["servers"][0]["oauth"] = {"refresh_token": "fixture-oauth"}
        saved = await self.step("save")
        self.assertNotIn("mcp_test_fixture", str(saved))
        self.assertNotIn("fixture-oauth", str(saved))
        self.s = {}
        await self.step("restore", data=self.rows(saved))
        self.assertEqual(self.s["servers"][0]["oauth"]["refresh_token"], "fixture-oauth")
        self.assertEqual(self.s["project_id"], 35)
        self.assertEqual(self.s["model"], "vendor/model")
        self.assertNotIn("mcp_test_fixture", str(self.s["history"]))
        self.s = {}
        await self.step("restore", 43, self.rows(saved))
        self.assertEqual((self.s["history"], self.s["servers"]), ([], []))
        os.environ["AGENT_STORAGE_KEY"] = Fernet.generate_key().decode()
        self.assertEqual((await self.step("restore", data=self.rows(saved)))["agent_restored"], "no")

    async def test_renamed_columns(self):
        """После переименования читаются внутренние ключи, проверяется владелец внутри записи."""
        os.environ["AGENT_STORAGE_KEY"] = Fernet.generate_key().decode()
        self.s.update(model="vendor/model", history=[{"role":"user", "content":"Привет"}])
        saved = await self.step("save")
        for uid in (42, 43):
            self.s = {}
            rows = {"agent_saved_" + key: [{"F": str(uid), "C": saved["agent_blob_" + key]}]
                    for key in ("state", "history")}
            result = await self.step("restore", uid, rows)
            if uid == 42:
                self.assertEqual(self.s["model"], "vendor/model")
                self.assertEqual(self.s["history"][0]["content"], "Привет")
            else:
                self.assertEqual(result["agent_restored"], "no")

    async def test_memory_only(self):
        """При отсутствии ключа ручной токен не попадает в хранилище даже в кодировке."""
        self.s.update(text="mcp_test_fixture")
        await self.step("token")
        self.assertEqual(self.s["servers"][0]["token"], "mcp_test_fixture")
        saved = await self.step("save")
        self.s = {}
        await self.step("restore", data=self.rows(saved))
        self.assertEqual(self.s["servers"], [])

    async def test_settings_and_logout(self):
        """Проверяет сброс диалога, изменение параметров и сохранение внешних серверов."""
        self.s.update(text="/settings max_rounds 8", history=[{"role": "user", "content": "Тест"}],
                      servers=[{"builder": True}, {"name": "other"}], project_id=15)
        await self.step("settings")
        self.assertEqual(self.s["settings"]["max_rounds"], 8)
        await self.step("reset")
        self.assertEqual((self.s["history"], self.s["project_id"]), ([], 15))
        await self.step("logout")
        self.assertEqual(self.s["servers"], [{"name": "other"}])
        self.assertEqual(self.s["project_id"], 0)

    async def test_auto_auth(self):
        """Проверяет фактические байты подписи, подмену владельца и отзыв доступа."""
        secret = "s" * 32
        owner = 41
        calls = []

        async def handler(request):
            """Отвечает тестовым токеном только при валидной подписи."""
            raw = await request.read()
            canonical = "\n".join(("POST", request.path, request.headers["X-Agent-Timestamp"],
                                    request.headers["X-Agent-Nonce"], hashlib.sha256(raw).hexdigest()))
            self.assertEqual(hmac.new(secret.encode(), canonical.encode(), "sha256").hexdigest(),
                             request.headers["X-Agent-Signature"])
            self.assertEqual(json.loads(raw)["id"], 42)
            calls.append(request.path)
            if request.path.endswith("disconnect"):
                return web.json_response({"success": True})
            if not owner:
                return web.json_response({"error": "CONNECTION_REVOKED"}, status=403)
            return web.json_response(dict(token="mcp_fake", ownerId=owner, connectionId=3, expiresAt="2099-01-01T00:00:00Z"))

        app = web.Application()
        app.router.add_post("/api/auth/agent/{action}", handler)
        runner = web.AppRunner(app)
        await runner.setup()
        self.addAsyncCleanup(runner.cleanup)
        await web.TCPSite(runner, "127.0.0.1", 0).start()
        os.environ.update(AGENT_AUTO_AUTH_ENABLED="1", AGENT_AUTO_AUTH_SECRET=secret,
                          BOT_BUILDER_URL=f"http://127.0.0.1:{runner.addresses[0][1]}/mcp")
        await self.step("auth")
        self.assertEqual(self.s["auth_status"], "unavailable")
        owner = 0
        self.assertEqual((await self.step("auth"))["agent_access"], "blocked")
        self.assertEqual(self.s["auth_status"], "revoked")
        self.s["text"] = "/token"
        self.assertEqual((await self.step("auth"))["agent_access"], "ready")
        self.s["text"] = "/start"
        owner = 42
        await self.step("auth")
        self.assertEqual(self.s["auth_status"], "ok")
        await self.step("auth")
        self.assertEqual(len(calls), 3)
        await self.step("logout")
        self.assertTrue(calls[-1].endswith("disconnect"))
        self.assertEqual(self.s["servers"], [])

    async def test_access_boundaries(self):
        """Изменение идентичности оператора сбрасывает старый контекст, перезапуск сохраняет свой."""
        os.environ["AGENT_MCP_TOKEN_42"] = "mcp_operator_1"
        self.s.update(text="/status", history=[dict(role="user", content="чужой диалог")])
        await self.step("auth")
        self.assertEqual(self.s["history"], [])
        self.s.update(settings={"max_tokens": 321}, history=[dict(role="user", content="свой диалог")])
        saved = await self.step("save")
        self.s = {}
        await self.step("restore", data=self.rows(saved))
        await self.step("auth")
        self.assertEqual(self.s["history"][0]["content"], "свой диалог")
        self.assertEqual(self.s["settings"]["max_tokens"], 321)
        os.environ["AGENT_MCP_TOKEN_42"] = "mcp_operator_2"
        self.s.update(project_id=99, project_confirmation={"key":"старый"}, ai={"messages":[]})
        await self.step("auth")
        self.assertEqual((self.s["history"], self.s["project_id"]), ([], 0))
        self.assertNotIn("project_confirmation", self.s)
        self.assertNotIn("ai", self.s)

    async def test_oauth_redaction(self):
        """Секреты из URL и OAuth исключаются из истории до сериализации."""
        self.s.update(servers=[dict(url="https://example.invalid/?access=demo%20value",
                                   oauth=dict(client_secret="hidden-client", refresh_token="hidden-refresh"))],
                      history=[dict(role="user", content="demo value hidden-client hidden-refresh")])
        await self.step("save")
        self.assertEqual(self.s["history"][0]["content"], "[скрыто] [скрыто] [скрыто]")

    async def test_old_builder_profile(self):
        """Переносит однопользовательскую запись старого формата и не восстанавливает её после выхода."""
        import sqlite3
        import tempfile
        from contextlib import closing
        with tempfile.TemporaryDirectory() as tmp:
            archive = Path(tmp) / "old.db"
            with closing(sqlite3.connect(archive)) as db:
                db.execute("CREATE TABLE users(telegram_user_id INTEGER PRIMARY KEY, mcp_token TEXT, active_project_id INTEGER)")
                db.executemany("INSERT INTO users VALUES (?,?,?)", [(42, " mcp_fixture_42 ", 9), (43, "mcp_fixture_43", 11)])
                db.commit()
            original = archive.read_bytes()
            os.environ["AGENT_LEGACY_SQLITE"] = str(archive)
            self.assertEqual((await self.step("restore"))["agent_restored"], "no")
            os.environ["AGENT_STORAGE_KEY"] = Fernet.generate_key().decode()
            self.assertEqual((await self.step("restore"))["agent_restored"], "yes")
            self.assertEqual(self.s["project_id"], 9)
            self.assertEqual(self.s["settings"], {})
            self.assertEqual(self.s["servers"][0]["token"], "mcp_fixture_42")
            self.assertEqual(self.s["servers"][0]["url"], os.environ["BOT_BUILDER_URL"])
            self.assertNotIn("mcp_fixture_43", str(self.s))
            saved = await self.step("save")
            self.assertNotIn("mcp_fixture", str(saved))
            self.s = {}
            await self.step("restore", data=self.rows(saved))
            self.assertEqual(len(self.s["servers"]), 1)
            await self.step("logout")
            saved = await self.step("save")
            self.s = {}
            await self.step("restore", data=self.rows(saved))
            self.assertEqual(self.s["servers"], [])
            self.assertEqual(archive.read_bytes(), original)
            self.s = {"chat_id": -88}
            await self.step("restore")
            self.assertEqual(self.s["servers"], [])

    async def test_legacy_auto_access(self):
        """Сохраняет происхождение доступа и защищает от дублирования и смены владельца."""
        key = Fernet.generate_key()
        os.environ["AGENT_STORAGE_KEY"] = key.decode()

        def state(data):
            """Упаковывает профиль точно так же, как защищённое хранилище бота."""
            value = Fernet(key).encrypt(json.dumps(["42", "state", data]).encode()).decode()
            return {"agent_saved_state": [{"telegram_id": "42", "payload": "v1:" + value}]}

        profile = dict(mcp_token="mcp_test", telegram_user_id=42, active_project_id=11,
                       auto_access=dict(token_hash=hashlib.sha256(b"mcp_test").hexdigest(),
                                        connection_id=24, expires_at="2099-01-01T00:00:00Z"))
        await self.step("restore", data=state(profile))
        self.assertEqual(self.s["servers"][0]["connection_id"], 24)
        self.assertTrue(self.s["servers"][0]["auto"])
        profile["servers"] = [dict(id=11, builder=True, token="mcp_new")]
        await self.step("restore", data=state(profile))
        self.assertEqual(self.s["servers"], profile["servers"])
        profile["telegram_user_id"] = 43
        self.assertEqual((await self.step("restore", data=state(profile)))["agent_restored"], "no")
