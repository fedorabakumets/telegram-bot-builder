"""@fileoverview Исполнение входных нод с изолированными апдейтами и транспортом Telegram."""
from pathlib import Path
import sys
import textwrap
from types import SimpleNamespace as Obj
import unittest
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import graph
import telegram_flow


class TelegramTest(unittest.IsolatedAsyncioTestCase):
    """Проверка сгенерированных фрагментов без вызовов Telegram или модели."""

    def setUp(self):
        """Собирает фрагменты заново, чтобы исключить наследование состояния."""
        graph.reset()
        telegram_flow.register()
        self.nodes = dict(graph._nodes)
        graph.reset()
        self.session = {}
        self.bot = Obj(id=99, me=AsyncMock(return_value=Obj(username="my_agent")), send_message=AsyncMock())
        self.user = Obj(id=1, is_bot=False)
        self.msg = Obj(chat=Obj(id=1, type="private"), text="", caption="", entities=[], caption_entities=[])
        self.ctx = dict(user_id=1, bot=self.bot, callback_query=Obj(from_user=self.user, message=self.msg),
                        user_data={}, dp=Obj(workflow_data={"agent_sessions": {1: self.session}}))

    async def run_node(self, name):
        """Исполняет тело ноды и возвращает значения для переходов."""
        source = self.nodes[name]["data"]["code"]
        exec("async def _node():\n" + textwrap.indent(source, "    ") + "\n    return locals()", self.ctx)
        return await self.ctx["_node"]()

    async def route(self, text="", callback="", pending=""):
        """Имитирует реальное и виртуальное событие с сохранённым состоянием."""
        self.msg.text = text
        self.ctx["user_data"]["callback_data"] = callback
        self.session["pending"] = pending
        node = "tg_callback" if callback else "tg_command" if text.startswith("/") else "tg_read"
        self.assertEqual((await self.run_node(node))["tg_event"], "accept")
        return (await self.run_node("tg_route"))["tg_destination"]

    @patch.dict("os.environ", {"TELEGRAM_ALLOWED_IDS": ""})
    async def test_commands(self):
        """Старые команды и дополнения обрабатываются ровно один раз."""
        routes = dict(start="start", help="help", projects="projects", bots="projects", servers="servers",
                      logout="logout", cancel="main", token="storage", status="storage", reset="storage",
                      model="storage", settings="storage")
        self.assertEqual(set(telegram_flow.COMMANDS), set(routes))
        for command, expected in routes.items():
            self.msg.text = "/" + command
            self.assertEqual((await self.run_node("tg_read"))["tg_event"], "end")
            self.assertFalse(self.ctx["user_data"].get("_stop_processing"))
            self.assertEqual(await self.route(self.msg.text), expected)
        self.assertEqual(await self.route("/token@my_agent mcp_example"), "storage")
        self.assertEqual(self.session["text"], "mcp_example")
        self.assertEqual(await self.route("Bearer mcp_example"), "storage")
        self.assertEqual(await self.route("Вот 123456:ABCDEFGHIJKLMNOPQRSTUVWXYZ012345"), "reply")
        self.assertEqual(self.session["text"], "")
        self.session["mcp_approval"] = {"nonce": "проверка"}
        self.assertEqual(await self.route("/cancel"), "main")
        self.assertNotIn("mcp_approval", self.session)
        self.assertEqual(await self.route("💬 Задача"), "task")
        self.assertEqual(await self.route("помоги"), "files")
        self.assertEqual(await self.route("сайт", pending="project:new"), "projects")
        self.assertEqual(await self.route("https://example.org", pending="server:url"), "servers")
        self.assertEqual(await self.route('{"mcpServers":{}}', pending="auth:token"), "servers")
        self.assertEqual(await self.route(callback="yes:mcp:123"), "confirm")

    @patch.dict("os.environ", {"TELEGRAM_ALLOWED_IDS": "1"})
    async def test_logout(self):
        """Чужой чат, повторный клик и отмена не отключают пользователя."""
        for consent in [False, True]:
            self.assertEqual(await self.route("/logout"), "logout")
            await self.run_node("tg_logout")
            yes, no = self.session["reply_markup"].inline_keyboard[0]
            self.msg.chat.id = -100
            self.assertEqual(await self.route(callback=yes.callback_data), "reply")
            self.msg.chat.id = 1
            self.assertEqual(await self.route(callback=(yes if consent else no).callback_data),
                             "storage" if consent else "reply")
            self.assertEqual(await self.route(callback=yes.callback_data), "reply")

    @patch.dict("os.environ", {"TELEGRAM_ALLOWED_IDS": "1"})
    async def test_group_and_stop(self):
        """Не передаёт фоновую беседу модели и не подменяет запрос во время остановки."""
        self.msg.chat = Obj(id=-2, type="supergroup")
        for text in ["агентство", "здесь агент", "/start@other"]:
            self.msg.text = text
            self.assertEqual((await self.run_node("tg_read"))["tg_event"], "end")
            self.assertTrue(self.ctx["user_data"]["_stop_processing"])
        self.assertEqual(await self.route("Агент, помоги!"), "files")
        self.session = self.ctx["dp"].workflow_data["agent_sessions"][(1, -2)]
        self.session["busy"] = True
        self.ctx["user_data"]["callback_data"] = "run:stop"
        self.assertEqual((await self.run_node("tg_callback"))["tg_event"], "end")
        self.assertTrue(self.session["cancelled"])
        self.assertEqual(self.session["text"], "Агент, помоги!")

    @patch.dict("os.environ", {"TELEGRAM_ALLOWED_IDS": "2"})
    async def test_denied(self):
        """Отказывает до загрузки доступа и истории."""
        self.msg.text = "/help"
        self.assertEqual((await self.run_node("tg_read"))["tg_event"], "end")
        self.bot.send_message.assert_awaited_once_with(1, "Нет доступа.")
        self.assertFalse(self.session)
