"""@fileoverview Исполнение проверок конфигурации графа без сетевых обращений."""
from pathlib import Path
import os
import sys
import textwrap
from types import SimpleNamespace
import unittest
from unittest.mock import patch, AsyncMock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import graph
import telegram_flow


class ConfigTest(unittest.IsolatedAsyncioTestCase):
    """Проверяет ранний отказ, допустимые границы и отдельный выбор модели."""

    def setUp(self):
        """Изолирует переменные оператора от тестовых данных."""
        graph.reset()
        telegram_flow.register()
        self.addCleanup(graph.reset)
        self.bot = AsyncMock()
        self.session = dict(chat_id=42, text="образец", message=None)
        self.ns = dict(dp=SimpleNamespace(workflow_data={"agent_sessions": {42: self.session}}),
                       user_id=42, bot=self.bot)

    async def execute(self, node="tg_preflight", **env):
        """Возвращает только переменные маршрутизации из реального кода узла."""
        with patch.dict(os.environ, env, clear=True):
            source = graph._nodes[node]["data"]["code"]
            exec("async def execute():\n" + textwrap.indent(source, "    ") + "\n    return locals()", self.ns)
            return {k:v for k,v in (await self.ns["execute"]()).items() if not k.startswith("_")}

    async def test_invalid(self):
        """Некорректная настройка не попадает в текст ответа, журнал и переменные сценария."""
        for key, value in (("AGENT_MAX_ROUNDS", "0"), ("AGENT_HISTORY_MESSAGES", "1"),
                           ("AGENT_MAX_RESULT_CHARS", "199"), ("AI_MAX_TOKENS", "bad"),
                           ("AI_TEMPERATURE", "nan"), ("AI_TEMPERATURE", "inf"),
                           ("MCP_TOOLS_CACHE_SECONDS", "-1"), ("TELEGRAM_ALLOWED_IDS", "42,no"),
                           ("BOT_BUILDER_URL", "https://secret:token@example.org/"),
                           ("BOT_BUILDER_URL", "https://example.org:90000/"),
                           ("BOT_BUILDER_URL", "ftp://example.org"),
                           ("AGENT_STORAGE_KEY", "bad-key")):
            with self.subTest(key=key):
                self.assertEqual(await self.execute(**{key:value}), {"agent_config": "blocked"})
                self.assertEqual(self.bot.send_message.await_args.kwargs["text"], "Проверьте настройку " + key + ".")
                self.assertFalse(self.session["busy"])
                self.assertFalse(self.session["text"])

    async def test_valid(self):
        """Пропускает граничные значения и локальный обмен для разработки."""
        self.assertEqual(await self.execute(AGENT_MAX_ROUNDS="1", AGENT_HISTORY_MESSAGES="2",
            AGENT_MAX_RESULT_CHARS="200", MCP_TOOLS_CACHE_SECONDS="0", AI_TEMPERATURE="0",
            TELEGRAM_ALLOWED_IDS="42, 17", BOT_BUILDER_URL="http://127.0.0.1:5000",
            AGENT_AUTO_AUTH_ENABLED="true", AGENT_AUTO_AUTH_SECRET="a"*32), {"agent_config":"ready"})
        self.bot.send_message.assert_not_awaited()

    async def test_auto(self):
        """Автоматическое подключение требует доверенного адреса и секрета."""
        for settings in ({}, {"BOT_BUILDER_URL":"https://example.org"}):
            result = await self.execute(AGENT_AUTO_AUTH_ENABLED="true", **settings)
            self.assertEqual(result["agent_config"], "blocked")

    async def test_model(self):
        """Меню доступно до настройки модели, а запрос требует ключа и выбранной модели."""
        self.assertEqual(await self.execute(), {"agent_config": "ready"})
        self.assertEqual((await self.execute("tg_model_check"))["agent_model_ready"], "blocked")
        self.assertIn("OPENROUTER_API_KEY", self.session["answer"])
        key = {"OPENROUTER_API_KEY":"sample"}
        self.assertEqual((await self.execute("tg_model_check", **key))["agent_model_ready"], "blocked")
        self.assertIn("/model", self.session["answer"])
        self.session["model"] = "local/example"
        self.assertEqual((await self.execute("tg_model_check", **key))["agent_model_ready"], "ready")
