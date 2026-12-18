"""@fileoverview Подмена Telegram API и хранения строк, без подмены обработчиков событий."""
import asyncio
import json
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from itertools import count

from aiogram import types
from aiogram.client.session.base import BaseSession

sequence = count(1)
identity = types.User(id=999999, is_bot=True, first_name="Агент", username="test_agent_bot")


def message(uid, text, outgoing=False, markup=None):
    """Формирует приватное сообщение Telegram с уникальным номером."""
    author = identity if outgoing else types.User(id=uid, first_name="Клиент", is_bot=False)
    return types.Message(message_id=next(sequence), date=datetime.now(timezone.utc), from_user=author,
                         chat=types.Chat(id=uid, type="private"), text=text, reply_markup=markup)


class Telegram(BaseSession):
    """Записывает реальные методы aiogram в порядке отправки."""
    def __init__(self):
        super().__init__()
        self.sent, self.methods = [], []
        self.polling = asyncio.Event()

    async def close(self):
        """Сетевой сессии нет."""

    async def stream_content(self, *args, **kwargs):
        """Поток загрузки файлов не используется."""
        yield b""

    async def make_request(self, bot, method, timeout=None):
        """Возвращает только объекты внешнего API."""
        name = method.__api_method__
        self.methods.append(name)
        if name == "getUpdates":
            self.polling.set()
            await asyncio.Event().wait()
        if name == "getUserProfilePhotos":
            return types.UserProfilePhotos(total_count=0, photos=[])
        if name == "getMe":
            return identity
        if name in ("sendMessage", "editMessageText"):
            result = message(int(method.chat_id), method.text, True, method.reply_markup)
            self.sent.append(result.as_(bot))
            return result
        if name in ("deleteMessage", "answerCallbackQuery", "sendChatAction", "editMessageReplyMarkup",
                    "setMyCommands", "deleteWebhook", "deleteMyCommands"):
            return True
        raise AssertionError(name)


class Storage:
    """Моделирует SQL операций bot_table с отдельными ID колонок."""
    def __init__(self):
        self.tables, self.columns, self.rows = {}, {}, {}
        self.messages, self.writes = [], []

    async def close(self):
        """Данные остаются для проверки перезапуска."""

    def terminate(self):
        """Аварийное закрытие пула не должно понадобиться."""
        raise AssertionError("Аварийное завершение тестового хранилища")

    @asynccontextmanager
    async def acquire(self):
        """Выдаёт соединение по протоколу asyncpg."""
        yield self

    transaction = acquire

    async def fetch(self, sql, *args):
        """Читает данные и подписи полей."""
        if "JOIN bot_tables" in sql or "FROM bot_tables" in sql:
            return []
        if "FROM bot_table_columns" in sql:
            return self.columns[args[0]]
        if "FROM bot_table_rows" in sql:
            return self.rows[args[0]]
        return []

    async def fetchval(self, sql, *args):
        """Получает индекс последней записи."""
        if "record_analytics_event_v2" in sql:
            self.writes.append(args)
            return {"inserted": True}
        if "MAX(row_index)" in sql:
            return len(self.rows[args[0]]) - 1
        return None

    async def fetchrow(self, sql, *args):
        """Создаёт или ищет таблицу."""
        if "INSERT INTO" in sql or "UPDATE " in sql:
            self.writes.append(args)
        if "INSERT INTO bot_messages " in sql:
            self.messages.append(args)
            return dict(id=next(sequence), user_id=args[2], message_type=args[3], created_at=datetime.now(timezone.utc))
        if "INSERT INTO bot_tables" in sql:
            name = args[1]
            self.tables[name] = {"id":name}
            self.columns[name], self.rows[name] = [], []
            return self.tables[name]
        if "FROM bot_tables" in sql:
            return self.tables.get(args[1])
        return None

    async def execute(self, sql, *args):
        """Сохраняет строки в исходном кодированном виде для теста перезапуска."""
        self.writes.append(args)
        if "INSERT INTO bot_table_columns" in sql:
            table, name, pos = args
            self.columns[table].append(dict(id=pos+1, name=name, settings={}))
        elif "INSERT INTO bot_table_rows" in sql:
            table, pos, data = args
            self.rows[table].append(dict(id=next(sequence), row_index=pos, data=json.loads(data)))
        elif "UPDATE bot_table_rows SET data = $1" in sql:
            row = next(r for rows in self.rows.values() for r in rows if r["id"] == args[1])
            row["data"] = json.loads(args[0])
        return "UPDATE 1"
