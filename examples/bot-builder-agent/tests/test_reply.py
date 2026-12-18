"""@fileoverview Проверка выдачи сообщений Telegram и очистки состояния без реального бота."""
import logging
from pathlib import Path
import re
import sys
import textwrap
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import graph
import reply


class ReplyTest(unittest.IsolatedAsyncioTestCase):
    """Сборка ветки ответа с имитацией API Telegram."""

    def setUp(self):
        """Изолирует граф и состояние каждого пользователя."""
        graph.reset()
        reply.register()
        self.nodes = dict(graph._nodes)
        graph.reset()
        self.bot = AsyncMock()
        self.s = dict(chat_id=8, busy=True, status_id=42, images=["data"], message=SimpleNamespace(message_id=7))
        self.ctx = dict(user_id=8, dp=SimpleNamespace(workflow_data={"agent_sessions": {8: self.s}}),
                        logging=logging, re=re, bot=self.bot)

    async def send(self, answer):
        """Проверяет порядок выполнения узлов до передачи состояния хранилищу."""
        self.s["answer"] = answer
        key = "agent_reply"
        variables = {}
        for _ in range(8):
            node = self.nodes[key]
            data = node["data"]
            if node["type"] == "condition":
                value = variables[data["variable"]]
                key = next(b["target"] for b in data["branches"] if b.get("value") == value or b["operator"] == "else")
                continue
            exec("async def _node():\n" + textwrap.indent(data["code"], "    ") + "\n    return locals()", self.ctx)
            variables.update(await self.ctx["_node"]())
            key = data["autoTransitionTo"]
            if key == "storage_save":
                break
        self.assertEqual(key, "storage_save")
        self.assertFalse(self.s["busy"])
        self.assertNotIn("status_id", self.s)
        self.bot.delete_message.assert_awaited_once_with(chat_id=8, message_id=42)

    async def test_long_text(self):
        """Учитывает суррогатные пары и прикрепляет разметку один раз."""
        text = "🚀" * 2800 + "\n" + "Привет" * 1000
        self.s["reply_markup"] = "кнопки"
        await self.send(text)
        parts = [call.kwargs for call in self.bot.send_message.await_args_list]
        self.assertGreater(len(parts), 1)
        self.assertEqual("".join(part["text"] for part in parts), text)
        self.assertTrue(all(len(part["text"].encode("utf-16-le")) <= 8192 for part in parts))
        self.assertTrue(all(not part.get("reply_markup") for part in parts[:-1]))
        self.assertEqual(parts[-1]["reply_markup"], "кнопки")
        self.assertNotIn("images", self.s)

    async def test_redact_and_edit(self):
        """Экранирует HTML, скрывает токены, сохраняет ожидающую операцию."""
        self.s.update(edit=True, mcp_approval={"nonce": "xyz"})
        token = "123456:" + "A" * 35
        await self.send("**Важно** <chat> " + token)
        options = self.bot.edit_message_text.await_args.kwargs
        self.assertEqual(options["message_id"], 7)
        self.assertNotIn(token, options["text"])
        self.assertIn("&lt;chat&gt;", options["text"])
        self.assertIn("mcp_approval", self.s)
        self.bot.send_message.assert_not_awaited()

    async def test_table(self):
        """Отправляет свежую таблицу через расширенный метод без повтора."""
        table = "| Имя | ID |\n| --- | --- |\n| Катя | 123 |"
        await self.send(table)
        self.assertEqual(self.bot.send_rich_message.await_args.kwargs["rich_message"].html,
                         "<table bordered><tr><th>Имя</th><th>ID</th></tr><tr><td>Катя</td><td>123</td></tr></table>")
        self.bot.send_message.assert_not_awaited()

    async def test_table_fallback(self):
        """При недоступности расширенного формата отправляет обычный текст."""
        self.bot.send_rich_message.side_effect = ValueError("формат недоступен")
        self.bot.delete_message.side_effect = RuntimeError("статус уже удалён")
        await self.send("| Имя | ID |\n| --- | --- |\n| Катя | 123 |")
        self.assertEqual(self.bot.send_message.await_args.kwargs["text"], "Имя · ID\nКатя · 123")

    async def test_invalid_markup(self):
        """Повторяет отправку обычным текстом после отказа Telegram обработать разметку."""
        from aiogram.exceptions import TelegramBadRequest
        from aiogram.methods import SendMessage
        self.bot.send_message.side_effect = [
            TelegramBadRequest(method=SendMessage(chat_id=8, text="x"), message="can't parse entities"), None]
        await self.send("**Текст**")
        self.assertEqual(self.bot.send_message.await_count, 2)
        self.assertIsNone(self.bot.send_message.await_args.kwargs["parse_mode"])
        self.assertEqual(self.bot.send_message.await_args.kwargs["text"], "Текст")

    async def test_formatting(self):
        """Сохраняет выравнивание, абзацы, код и экранированный разделитель."""
        await self.send("Описание\nСтрока\n\n| _Имя_ | **ID** |\n| :---: | ---: |\n"
                        "| A\\|B & <x> | `a|b` |\n```py\n**literal** <x>\n```\n\nГотово")
        html = self.bot.send_rich_message.await_args.kwargs["rich_message"].html
        self.assertIn("<p>Описание<br>Строка</p>", html)
        self.assertIn('<th align="center"><i>Имя</i></th>', html)
        self.assertIn('<th align="right"><b>ID</b></th>', html)
        self.assertIn("A|B &amp; &lt;x&gt;", html)
        self.assertIn("<code>a|b</code>", html)
        self.assertIn("<pre>**literal** &lt;x&gt;</pre>", html)
        self.assertTrue(html.endswith("<p>Готово</p>"))

    async def test_wide_table(self):
        """Для таблицы из 21 колонки используются строки с разделителем."""
        row = "|".join(map(str, range(21)))
        await self.send(row + "\n" + "|".join(["---"]*21) + "\n" + row)
        self.bot.send_rich_message.assert_not_awaited()
        self.assertEqual(self.bot.send_message.await_args.kwargs["text"], (row + "\n" + row).replace("|", " · "))

    async def test_identifiers(self):
        """Защищает код, слова с подчёркиваниями и обычный текст от HTML-инъекций."""
        await self.send("__жирный__ *курсив* user_name_first `**код**` <b>текст</b>")
        self.assertEqual(self.bot.send_message.await_args.kwargs["text"],
                         "<b>жирный</b> <i>курсив</i> user_name_first <code>**код**</code> &lt;b&gt;текст&lt;/b&gt;")

    async def test_split_code(self):
        """Большой блок кода делится на валидные фрагменты с сохранением экранирования."""
        await self.send("```\n" + "🚀&" * 2048 + "\n```")
        parts = [call.kwargs["text"] for call in self.bot.send_message.await_args_list]
        self.assertGreater(len(parts), 1)
        self.assertTrue(all(p.startswith("<pre>") and p.endswith("</pre>") for p in parts))
        self.assertEqual("".join(p[5:-6] for p in parts), "🚀&amp;" * 2048)
