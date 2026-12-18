"""@fileoverview Исполнение узлов OpenRouter с подменой транспорта без внешних запросов."""
import copy
import os
from pathlib import Path
import sys
import textwrap
from types import SimpleNamespace
import unittest
from unittest.mock import patch, AsyncMock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ai
import graph


def choice(text="", calls=None, reason="stop"):
    """Возвращает структуру ответа совместимого провайдера."""
    return {"choices": [{"message": {"content": text, "tool_calls": calls}, "finish_reason": reason}]}


def call(number, args="{}"):
    """Создаёт вызов инструмента с заданными аргументами."""
    return {"id": str(number), "type": "function", "function": {"name": "lookup", "arguments": args}}


class TestAI(unittest.IsolatedAsyncioTestCase):
    """Проверяет настоящий граф переходов, включая циклы повторов и результатов."""

    def setUp(self):
        graph.reset()
        ai.register()
        self.requests = []
        self.calls = []
        self.session = dict(text="Вопрос", images=["data:image/jpeg;base64,QQ=="],
                            tools=[{"type": "function", "function": {"name": "lookup"}}],
                            settings={"max_rounds": 2}, project_id=34, has_builder=True)
        self.ns = dict(user_id=42, dp=SimpleNamespace(workflow_data={"agent_sessions": {42: self.session}}))

    async def run_flow(self, *answers):
        """Подменяет только HTTP и вызов инструмента на выходе с листа."""
        replies = iter(answers)

        def post(session, url, **kwargs):
            self.requests.append(copy.deepcopy(kwargs["json"]))
            reply = next(replies)
            if isinstance(reply, Exception):
                raise reply
            response = AsyncMock()
            response.__aenter__.return_value = response
            response.status = reply if isinstance(reply, int) else 200
            response.json.return_value = reply
            return response

        node = "ai_start"
        with patch.dict(os.environ, {"OPENROUTER_API_KEY": "test-key-not-real", "AI_MODEL": "test/model",
                                     "AGENT_HISTORY_MESSAGES": "40"}), patch("aiohttp.ClientSession.post", post), patch("asyncio.sleep", AsyncMock()):
            for _ in range(100):
                if node == "agent_reply":
                    return self.session["answer"]
                if node == "tool_status":
                    self.calls.append(self.session["tool_call"])
                    self.session["tool_result"] = "ответ mcp_testsecret"
                    node = "ai_tool_result"
                    continue
                block = graph._nodes[node]
                data = block["data"]
                if block["type"] == "set_variable":
                    for item in data["assignments"]:
                        self.ns[item["variable"]] = item["value"]
                elif block["type"] == "condition":
                    node = next(branch["target"] for branch in data["branches"]
                                if branch["operator"] == "else" or self.ns[data["variable"]] == branch["value"])
                    continue
                else:
                    body = textwrap.indent(data["code"] + "\nreturn locals()", "    ")
                    exec("async def _run():\n" + body, self.ns)
                    result = await self.ns["_run"]()
                    if "ai_status" in result:
                        self.ns["ai_status"] = result["ai_status"]
                node = data["autoTransitionTo"]
        self.fail("Цикл не завершился")

    async def test_context(self):
        self.session.update(text="mcp_testsecret", history=[dict(role="user", content=str(i)) for i in range(60)])
        self.assertEqual(await self.run_flow(choice("Готово")), "Готово")
        msgs = self.requests[0]["messages"]
        self.assertEqual(len(msgs), 42)
        self.assertIn("пользователя: 34", msgs[0]["content"])
        self.assertEqual(msgs[-1]["content"][-1]["type"], "image_url")
        self.assertNotIn("base64", str(self.session["history"]))
        self.assertNotIn("mcp_testsecret", str(msgs))

    async def test_multiple_calls_and_limit(self):
        reply = await self.run_flow(choice(calls=[call(1), call(2)]), choice('lookup({"x":1})'), choice("Итог"))
        self.assertEqual(reply, "Итог")
        self.assertEqual(len(self.calls), 3)
        self.assertEqual([x["tool_call_id"] for x in self.requests[1]["messages"][-2:]], ["1", "2"])
        self.assertNotIn("mcp_testsecret", str(self.requests))
        self.assertNotIn("tools", self.requests[-1])
        self.assertEqual(self.requests[-1]["messages"][-1]["content"], ai.FORCE)

    async def test_empty_retry(self):
        reply = await self.run_flow(choice(calls=[call(1)]), choice(), {}, choice())
        self.assertIn("MODEL_EMPTY_RESPONSE", reply)
        self.assertEqual(len(self.requests), 4)
        self.assertEqual(len(self.calls), 1)
        self.assertEqual(self.requests[1], self.requests[-1])

    async def test_errors(self):
        for response, text in [(401, "401"), (429, "429"), (500, "500"), (TimeoutError(), "ожидания"),
                               (choice(reason="length"), "MODEL_TOKEN_LIMIT"), (choice(reason="content_filter"), "MODEL_CONTENT_FILTER"),
                               (choice(calls=[call(1), call(2, "{")]), "JSON"), (["wrong"], "некорректный")]:
            with self.subTest(response=response):
                self.requests.clear()
                self.assertIn(text, await self.run_flow(response))
                self.assertEqual(len(self.requests), 1)
                self.assertFalse(self.calls)

    async def test_message_continuation(self):
        """Подпись провайдера сохраняется до ответа и не записывается в историю."""
        first = choice(calls=[call(1)])
        first["error"] = None
        first["choices"][0]["error"] = None
        details = [{"type": "reasoning.encrypted", "data": "opaque-signature"}]
        first["choices"][0]["message"]["reasoning_details"] = details
        self.assertEqual(await self.run_flow(first, choice("Готово")), "Готово")
        self.assertEqual(self.requests[1]["messages"][-2]["reasoning_details"], details)
        self.assertNotIn("opaque-signature", str(self.session["history"]))
        self.assertEqual(self.requests[0]["tools"][0]["function"]["parameters"],
                         {"type": "object", "properties": {}})

    async def test_connection_credentials(self):
        """Скрывает параметры URL и заголовки сервера в контексте и истории."""
        self.session.update(servers=[dict(url="https://example.org/mcp?token=querysecret",
                                          headers={"Authorization":"Bearer examplesecret"})],
                            text="querysecret examplesecret")
        await self.run_flow(choice("Готово"))
        for secret in ("querysecret", "examplesecret"):
            self.assertNotIn(secret, str(self.requests))
            self.assertNotIn(secret, str(self.session["history"]))

    async def test_public_mcp_name(self):
        """Текстовый вызов сервера с префиксом mcp_ распознаётся до маскирования секретов."""
        self.session["tools"][0]["function"]["name"] = "mcp_example__lookup"
        reply = await self.run_flow(choice('mcp_example__lookup({"key":"abc"})'), choice("Ответ"))
        self.assertEqual(reply, "Ответ")
        self.assertEqual(self.calls[0]["function"]["name"], "mcp_example__lookup")

    async def test_oauth_credentials(self):
        """Скрывает параметры адреса и секреты OAuth во всех запросах к модели."""
        credentials = ["client-value", "client-value-refresh", "access-value", "url:value", "url%3Avalue", "X37"]
        self.session.update(servers=[dict(url="https://example.org/mcp?token=url%3Avalue&key=X37",
                            oauth=dict(client_secret=credentials[0], refresh_token=credentials[1],
                                       access_token=credentials[2]))], text=" ".join(credentials))
        self.session["tools"][0]["function"]["description"] = " ".join(credentials)
        await self.run_flow(choice(calls=[call(1)]), choice(" ".join(credentials)))
        for secret in credentials:
            self.assertNotIn(secret, str(self.requests))
            self.assertNotIn(secret, str(self.session["history"]))

    async def test_url_parameters_preserve_identifiers(self):
        """Версия API и номер страницы не должны ломать ID вызовов, числа и текст."""
        self.session.update(
            servers=[dict(url="https://example.org/mcp?v=1&page=2&api_key=A%2BB&opaque=ab0123456789cdef")],
            text="Проект 51, версия 1, страница 2. A+B A%2BB ab0123456789cdef",
        )
        reply = await self.run_flow(choice(calls=[call(1), call(2)]), choice("1 2 51"))
        self.assertEqual(reply, "1 2 51")
        self.assertEqual([x["id"] for x in self.calls], ["1", "2"])
        self.assertIn("Проект 51, версия 1, страница 2.", str(self.requests))
        for secret in ("A+B", "A%2BB", "ab0123456789cdef"):
            self.assertNotIn(secret, str(self.requests))
            self.assertNotIn(secret, str(self.session["history"]))

    async def test_no_builder_prompt(self):
        """Не добавляет инструкции конструктора без соответствующего подключения."""
        self.session["has_builder"] = False
        await self.run_flow(choice("Готово"))
        prompt = self.requests[0]["messages"][0]["content"]
        self.assertIn("не подключён", prompt)
        self.assertNotIn("db_delete_project", prompt)
        self.assertNotIn("пользователя: 34", prompt)
