"""@fileoverview Исполнение веток проектов и ботов без MCP и внешних запросов."""
import json
from pathlib import Path
import re
import sys
import textwrap
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import graph
import projects
import telegram_flow


class ProjectsTest(unittest.IsolatedAsyncioTestCase):
    """Проверяет вызовы и подтверждения на реальных фрагментах проекта."""

    def setUp(self):
        """Собирает ветку без записи графа на диск."""
        graph.reset()
        telegram_flow.register()
        projects.register()
        self.nodes = dict(graph._nodes)
        graph.reset()
        self.s = dict(chat_id=8, message=SimpleNamespace(delete=AsyncMock()))
        self.ctx = dict(user_id=8, dp=SimpleNamespace(workflow_data={"agent_sessions": {8: self.s}}),
                        json=json, re=re, user_data={})

    async def node(self, key):
        """Выполняет код и передаёт переменные следующему условию."""
        source = self.nodes[key]["data"]["code"]
        exec("async def _node():\n" + textwrap.indent(source, "    ") + "\n    return locals()", self.ctx)
        self.ctx["user_data"].update({k: v for k, v in (await self.ctx["_node"]()).items() if not k.startswith("_")})

    async def action(self, cb="", text=""):
        """Идёт через реальный Telegram-маршрут, затем выбирает команду MCP."""
        self.s.update(callback=cb, text=text)
        await self.node("tg_route")
        self.assertEqual(self.ctx["user_data"]["tg_destination"], "projects")
        await self.node("projects_start")
        route = self.ctx["user_data"]["project_route"]
        branches = self.nodes["project_action"]["data"]["branches"]
        target = next(b["target"] for b in branches if b.get("value") == route or b["operator"] == "else")
        if target != "agent_reply":
            await self.node(target)
        return route

    async def confirm(self, cb):
        """Получает кнопки конкретного запроса подтверждения."""
        await self.action(cb)
        yes, no = self.s["reply_markup"].inline_keyboard[0]
        self.assertLessEqual(len(yes.callback_data.encode()), 64)
        return yes.callback_data, no.callback_data

    async def test_confirmation(self):
        """Отмена, повтор и истечение срока не запускают опасную операцию."""
        for cb, op, tool in [("p:del:7", "pdel", "delete_project"), ("b:del:7:2", "bdel", "delete_bot_token"),
                             ("b:stop:7:2", "stop", "stop_bot")]:
            old, no = await self.confirm(cb)
            self.assertEqual(await self.action(no), "reply")
            yes, _ = await self.confirm(cb)
            self.assertNotEqual(old, yes)
            self.assertEqual(await self.action(old), "reply")
            self.s["project_confirmation"]["expires"] = 0
            self.assertEqual(await self.action(yes), "reply")
            yes, _ = await self.confirm(cb)
            self.assertEqual(await self.action(yes), op + "_confirmed")
            self.assertTrue(self.s["project_args"]["confirm"])
            self.assertEqual(self.s["project_tool"], "db_" + tool)
            self.assertEqual(await self.action(yes), "reply")

    async def test_cards(self):
        """Открывает проект, выбирает бота и проверяет допустимые сроки и команды."""
        self.assertEqual(await self.action(text="/bots"), "list")
        self.assertEqual(await self.action("p:open:7"), "open")
        self.assertEqual(await self.action("b:card:9:4"), "card")
        self.assertEqual(self.s["project_id"], 9)
        for op in ("stat", "logs", "start", "re"):
            self.assertEqual(await self.action("b:" + op + ":9:4"), op)
            if op in ("start", "re"):
                self.assertEqual(await self.action("b:" + op + ":9:4"), "reply")
        self.assertEqual(await self.action("b:ret:9:4:13"), "reply")
        self.assertEqual(await self.action("b:ret:9:4:30"), "ret")
        self.assertEqual(self.s["project_args"]["messages_retention_days"], 30)

    async def test_token(self):
        """Удаляет сообщение с токеном и не показывает секрет из ответа."""
        await self.action("p:open:7")
        await self.action("b:add")
        token = "123456:" + "X" * 36
        self.assertEqual(await self.action(text=token), "token")
        self.s["message"].delete.assert_awaited_once()
        self.s.update(project_error=token)
        await self.node("projects_result")
        self.assertNotIn(token, self.s["answer"])
        self.assertNotIn("project_args", self.s)

    async def test_projects(self):
        """Проверяет страницы и различает подготовку и сохранение проекта."""
        self.assertEqual(await self.action("p:alist:1"), "list")
        self.s["project_result"] = {"projects": [dict(id=i, name=f"Проект {i}") for i in range(1, 13)]}
        await self.node("projects_result")
        self.assertEqual(self.s["answer"], "11. Проект 11\n12. Проект 12")
        for outcome in ("prepared", "saved"):
            await self.action("p:new")
            self.assertEqual(await self.action(text="Тест"), "create")
            self.s.update(project_execution=dict(outcome=outcome, persistence=dict(confirmed=outcome == "saved")),
                          project_result={"projectId": 7})
            await self.node("projects_result")
            self.assertEqual(self.s.get("project_id"), 7 if outcome == "saved" else None)

    async def test_unconfirmed_write(self):
        """Серверное подтверждение важнее заполненного ответа."""
        for execution, result in [
            ({"outcome": "unknown"}, {"projectId": 7}),
            ({"outcome": "saved", "persistence": {"confirmed": False}}, {"projectId": 7}),
            ({"outcome": "saved", "persistence": {"confirmed": True}}, {"ok": False, "projectId": 7}),
            ({}, {"id": -4}), ({}, {"projectId": "не число"}),
        ]:
            self.s.update(project_id=2, project_tool="db_create_project",
                          project_execution=execution, project_result=result)
            await self.node("projects_result")
            self.assertEqual(self.s["project_id"], 2)
            self.assertNotIn("Проект создан", self.s["answer"])

    async def test_bad_list(self):
        """Отличает пустой список от повреждённого ответа сервера."""
        for tool, field in [("db_list_projects", "projects"), ("db_list_bot_tokens", "tokens")]:
            for invalid in [None, "invalid", {}, [{}], [{"id": True}]]:
                self.s.update(project_tool=tool, project_result={field: invalid})
                await self.node("projects_result")
                self.assertIn("Не удалось разобрать", self.s["answer"])
