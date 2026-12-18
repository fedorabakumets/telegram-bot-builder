"""@fileoverview Исполнение настоящего модуля bot.py, включая диспетчер и переходы по листам."""
import asyncio
import importlib.util
import logging
import io
import os
import sys
from pathlib import Path
from unittest.mock import patch

from aiogram import types
from cryptography.fernet import Fernet

from checks import failures, isolation, tools, compact, group, cancellation, privacy
from services import Services, calls
from transport import Storage, Telegram, message, sequence


class Runtime:
    """Управляет жизненным циклом независимого экземпляра сгенерированного модуля."""
    def __init__(self, path, storage):
        spec = importlib.util.spec_from_file_location("generated_agent", path)
        self.bot = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.bot)
        self.api = Telegram()
        self.bot.bot.session = self.api
        self.storage = storage
        self.log = logging.StreamHandler(io.StringIO())
        logging.getLogger().addHandler(self.log)

    async def start(self):
        """Запускает штатный main и ждёт начала получения обновлений."""
        async def open_pool(*args, **kwargs):
            return self.storage

        self.bot._worker_manages_signals = True
        with patch("asyncpg.create_pool", open_pool):
            self.task = asyncio.create_task(self.bot.main())
            ready = asyncio.create_task(self.api.polling.wait())
            await asyncio.wait((ready, self.task), timeout=12, return_when=asyncio.FIRST_COMPLETED)
            if self.task.done():
                await self.task
            assert self.api.polling.is_set(), self.api.methods

    async def close(self):
        """Освобождает ресурсы aiogram."""
        self.bot._bot_stop_event.set()
        await asyncio.wait_for(self.task, timeout=15)
        self.bot._unwrap_message_answer(self.bot.bot)
        logging.getLogger().removeHandler(self.log)

    async def send(self, text, uid=42, source=None):
        """Подаёт входящее сообщение или нажатие кнопки и возвращает сообщения адресата."""
        msg = message(uid, text)
        if source:
            cb = types.CallbackQuery(id=str(next(sequence)), chat_instance="local", from_user=msg.from_user,
                                     message=source, data=text)
            update = types.Update(update_id=next(sequence), callback_query=cb)
        else:
            update = types.Update(update_id=next(sequence), message=msg)
        index = len(self.api.sent)
        await asyncio.wait_for(self.bot.dp.feed_update(self.bot.bot, update), timeout=12)
        replies = [m for m in self.api.sent[index:] if m.chat.id == uid]
        assert replies, (text, uid, self.api.methods[-5:])
        return replies[-1]

    def session(self, uid=42):
        """Получает текущую сессию для проверки изоляции и восстановления."""
        return self.bot.dp.workflow_data["agent_sessions"][uid]


async def check(bot, services):
    """Проверяет команды, чат и инструменты на полной схеме переходов."""
    first = await bot.send("/start")
    assert first.reply_markup, first.text
    menu = {b.callback_data for row in first.reply_markup.inline_keyboard for b in row}
    assert "nav:account" in menu, menu
    account = await bot.send("nav:account", source=first)
    assert "Подключение" in account.text, account.text
    for cmd in ("help", "status", "token", "cancel", "settings", "projects", "bots", "servers", "cancel"):
        await bot.send("/" + cmd)
    services.queue.append("Привет от модели")
    reply = await bot.send("Скажи привет")
    assert "Привет от модели" in reply.text, reply.text
    assert services.requests[-1]["messages"][-1]["content"] == "Скажи привет"
    assert {"initialize", "tools/list"} <= {r["method"] for r in services.rpc}, services.rpc
    services.queue += [calls("db_list_projects"), "Проекты получены"]
    assert "Проекты получены" in (await bot.send("Покажи список проектов")).text
    tools = [m for m in services.requests[-1]["messages"] if m["role"] == "tool"]
    assert tools and "TestProject123" in tools[-1]["content"], tools
    assert not services.violations, services.violations
    print("Команды, меню, запрос OpenRouter и реальный обмен MCP с локальным сервером проверены.")


async def main(path):
    """Изолирует настройки и проверяет повторную загрузку после завершения бота."""
    allowed = {"PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA"}
    env = {k:v for k, v in os.environ.items() if k in allowed}
    env.update(BOT_TOKEN="999999:local_transport", PROJECT_ID="101", LOG_LEVEL="ERROR",
               AI_MODEL="test/model", OPENROUTER_API_KEY="local-model-test", MCP_ALLOW_PRIVATE="true",
               AGENT_MCP_TOKEN_42="mcp_FAKE_FOR_TESTING", AGENT_MCP_TOKEN_52="mcp_FAKE_COMPACT", AGENT_HISTORY_MESSAGES="10", AGENT_MAX_ROUNDS="3",
               BOT_PRIVATE_INPUT="true", AGENT_STORAGE_KEY=Fernet.generate_key().decode(), PYTHON_DOTENV_DISABLED="1")
    storage, services = Storage(), Services()
    with patch.dict(os.environ, env, clear=True), patch("dotenv.load_dotenv", return_value=False):
        async with services.serve():
            bot = Runtime(path, storage)
            await bot.start()
            try:
                await check(bot, services)
                await failures(bot, services)
                await tools(bot, services)
                await isolation(bot, services, storage)
                assert bot.session()["history"]
                await compact(bot, services)
                await cancellation(bot, services)
                await group(bot, services)
                await privacy(bot, services, storage)
            finally:
                await bot.close()
            restored = Runtime(path, storage)
            await restored.start()
            try:
                await restored.send("/status")
                await restored.send("/status", 52)
                assert restored.session(52)["model"] == "test/compact"
                assert "Личное письмо" in str(restored.session()["history"])
            finally:
                await restored.close()
    print("Успешное завершение и восстановление истории из хранилища.")


if __name__ == "__main__":
    logging.basicConfig(level=logging.ERROR)
    asyncio.run(main(Path(sys.argv[1])))
