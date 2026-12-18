"""@fileoverview Проверка узлов вложений, поиска и статусов без Telegram и внешних запросов."""
import asyncio
from pathlib import Path
import sys
import textwrap
from types import SimpleNamespace as Obj
import unittest
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import extras
import ai
import graph
from extra_steps.page import _page_text
from extra_steps.status import _progress
from extra_steps.images import _load_images
from extra_steps.download import _download_page, _BlockedPage


class _Response:
    """Замена ответа SearXNG с чтением параметров запроса."""

    def __init__(self, data):
        self.data = data
        self.content = self
        self.status = 200

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass

    def raise_for_status(self):
        pass

    async def iter_chunked(self, size):
        import json
        yield json.dumps({"results": self.data}).encode()


class TestExtras(unittest.IsolatedAsyncioTestCase):
    """Выполняет рабочие исходники кода так же, как обработчик code."""

    def setUp(self):
        graph.reset()
        extras.register()
        self.user = {"chat_id": 8, "text": "Вопрос"}
        self.bot = AsyncMock()
        self.bot.send_message.return_value = Obj(message_id=7)
        self.dp = Obj(workflow_data={"agent_sessions": {8: self.user}})

    async def run_step(self, name, uid=8):
        """Применяет асинхронную обёртку и возвращает локальные данные узла."""
        body = graph._nodes[name]["data"]["code"]
        ns = dict(dp=self.dp, user_id=uid, bot=self.bot, asyncio=asyncio)
        exec("async def _entry():\n" + textwrap.indent(body, "    ") + "\n    return locals()", ns)
        return await ns["_entry"]()

    async def test_files(self):
        img = Obj(file_id="large", file_size=6)
        reply = Obj(photo=[], document=Obj(file_id="file", file_size=6, mime_type="image/png"))
        self.user.update(message=Obj(photo=[Obj(), img], reply_to_message=reply))
        self.bot.get_file.side_effect = lambda fid: Obj(file_path=fid + ".png", file_size=6)
        self.bot.download_file.side_effect = lambda path, destination: destination.write(b"images")
        await self.run_step("files_start")
        self.assertEqual(self.user["images"], ["data:image/png;base64,aW1hZ2Vz"] * 2)
        self.assertEqual(self.bot.get_file.await_args_list[0].args, ("large",))
        img.file_size = (6 << 20) + 1
        self.bot.get_file.side_effect = lambda fid: Obj(file_path=fid + ".bin", file_size=6)
        self.assertEqual(await _load_images(self.bot, self.user["message"]), ["data:image/png;base64,aW1hZ2Vz"])
        self.user["message"].reply_to_message = None
        self.assertEqual(await _load_images(self.bot, self.user["message"]), [])

    def test_metadata_and_lines(self):
        """Для короткой статьи сохраняем заголовок Open Graph и основное описание."""
        html = ('<meta property="og:title" content="Отчёт"><meta name="description" content="Итоги">'
                '<meta property="og:description" content="Запасной"><p>Первая</p><p>Вторая</p>')
        self.assertEqual(_page_text(html.encode()), ("Отчёт", "Отчёт: Итоги\nПервая\nВторая"))
        self.assertEqual(_page_text(b"   \n\t "), ("", ""))

    async def test_unavailable_search(self):
        """Перенаправление поиска и пустой резервный ответ не означают успешный поиск."""
        self.user["tool_call"] = {"function": dict(name="web_search", arguments='{"query":"курс"}')}
        response = _Response([{"title": "Скрытый", "url": "https://example.org"}])
        response.status = 302
        with patch("aiohttp.ClientSession.get", side_effect=[response, _Response([])]):
            await self.run_step("web_start")
        self.assertIn("недоступны", self.user["tool_result"])

    def test_private_status(self):
        """Не выводим похожую на секрет строку в статусе инструмента."""
        self.user["tool_call"] = {"function": {"name": "mcp_private"}}
        self.assertNotIn("mcp_private", _progress(self.user))

    async def test_parallel(self):
        users = self.dp.workflow_data["agent_sessions"]
        users[9] = {"text": ""}
        results = await asyncio.gather(self.run_step("files_start"), self.run_step("files_start", 9))
        self.assertEqual([x["files_route"] for x in results], ["ok", "error"])
        self.assertNotIn("answer", self.user)

    def test_extract(self):
        html = '<title>Тест</title><script>leak</script><nav>leak</nav><main>' + 'Я'*13000 + '</main>'
        title, text = _page_text(html.encode("cp1251"), "windows-1251")
        self.assertEqual(title, "Тест")
        self.assertEqual(text, 'Я'*12000 + '…')

    async def test_local_denied(self):
        with patch("aiohttp.TCPConnector._wrap_create_connection", new_callable=AsyncMock) as connect:
            with self.assertRaises(_BlockedPage):
                await _download_page("http://127.0.0.1/")
            connect.assert_not_called()

    async def test_search(self):
        self.user["tool_call"] = {"function": dict(name="web_search", arguments='{"query":"курс"}')}
        results = [{"title": "Сервис", "url": "https://bing.com/search"},
                   {"title": "Источник", "url": "https://example.org", "content": "Данные"}]
        with patch("aiohttp.ClientSession.get", side_effect=[_Response([]), _Response(results)]) as fetch:
            await self.run_step("web_start")
        self.assertEqual(fetch.call_args.kwargs["params"]["language"], "ru")
        self.assertEqual(fetch.call_args.kwargs["params"]["engines"], "bing,mojeek")
        self.assertIn("Источник", self.user["tool_result"])
        self.assertNotIn("Сервис", self.user["tool_result"])
        self.assertNotIn("web_task", self.user)

    async def test_gateway(self):
        """Ключ и запрос не попадают в URL, переход на другой сервер запрещён."""
        from extra_steps.search import _search
        import aiohttp
        import os
        def send(session, url, **kwargs):
            """Проверяет заголовок сессии и тело запроса."""
            self.assertEqual(session.headers["Authorization"], "Bearer example")
            self.assertEqual(url, "https://gateway.example/search")
            self.assertFalse(kwargs["allow_redirects"])
            self.assertEqual(kwargs["json"]["q"], "пример")
            return _Response([{"title":"Страница", "url":"https://example.org"}])
        with patch.dict(os.environ, SEARXNG_API_KEY="example", SEARXNG_URL="https://gateway.example"):
            with patch.object(aiohttp.ClientSession, "post", send):
                self.assertIn("Страница", await _search("пример", 1))
            os.environ["SEARXNG_URL"] = "http://gateway.example"
            with self.assertRaises(ValueError):
                await _search("пример", 1)

    async def test_status(self):
        await self.run_step("status_start")
        self.assertEqual(self.user["status_id"], 7)
        self.user["tool_call"] = {"function": {"name": "web_search"}}
        self.assertEqual((await self.run_step("tool_status"))["tool_route"], "web")
        self.user["tools"] = [self.user["tool_call"]]
        self.assertEqual((await self.run_step("tool_status"))["tool_route"], "mcp")
        self.user["cancelled"] = True
        self.assertEqual((await self.run_step("tool_status"))["tool_route"], "stop")

    async def test_web_returns_to_agent(self):
        """После пустой страницы поиск даёт контекст модели с исходным ID вызова."""
        ai.register()
        state = dict(max_chars=12000, messages=[], transcript=[], turn=1, rounds=2, queue=[])
        self.user.update(ai=state, tool_call=dict(id="fetch42", type="function",
                         function=dict(name="fetch_url", arguments='{"url":"example.org?private=1"}')))
        self.assertEqual((await self.run_step("tool_status"))["tool_route"], "web")
        page = _Response([])
        page.content_type, page.charset = "text/plain", "utf-8"

        async def empty(size):
            yield b"   \n"

        page.iter_chunked = empty
        fallback = _Response([dict(title="Источники", url="https://example.org/article", content="mcp_testsecret")])
        with patch("aiohttp.ClientSession.get", side_effect=[page, fallback]) as fetch:
            await self.run_step("web_start")
        self.assertEqual(fetch.call_args.kwargs["params"]["q"], "https://example.org")
        self.assertEqual((await self.run_step("ai_tool_result"))["ai_status"], "request")
        self.assertEqual(state["messages"], state["transcript"])
        message = state["messages"][0]
        self.assertEqual(message["tool_call_id"], "fetch42")
        self.assertIn("Источники", message["content"])
        self.assertNotIn("mcp_testsecret", message["content"])

    def test_action(self):
        self.user["tool_call"] = {"function": dict(name="call_action",
            arguments='{"action_id":"db_add_node","token":"hidden"}')}
        self.assertEqual(_progress(self.user), "Добавляю ноду · db_add_node")

    async def test_fetch_page(self):
        self.user["tool_call"] = {"function": dict(name="fetch_url", arguments='{"url":"example.org"}')}
        response = _Response([])
        response.status = 200
        response.content_type, response.charset = "text/html", "utf-8"

        async def chunks(size):
            yield b"<html><title>Title</title><article>Text</article></html>"

        response.iter_chunked = chunks
        with patch("aiohttp.ClientSession.get", return_value=response):
            await self.run_step("web_start")
        self.assertIn("Title", self.user["tool_result"])
        self.assertIn("Text", self.user["tool_result"])
