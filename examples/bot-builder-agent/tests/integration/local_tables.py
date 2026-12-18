"""@fileoverview Проверка сгенерированных операций PostgreSQL только на временных таблицах локального сервера."""
import asyncio
import base64
import json
import os
from contextlib import asynccontextmanager
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from urllib.parse import urlsplit

import asyncpg
from dotenv import dotenv_values
from run import Runtime


def payload(uid, kind, value):
    """Создаёт несекретные данные в формате открытой строки сценария."""
    data = json.dumps([str(uid), kind, value]).encode()
    return "public:" + base64.urlsafe_b64encode(data).decode()


async def main():
    """Запускает четыре табличных обработчика с переименованными колонками и синтетическими данными."""
    dsn = os.getenv("DATABASE_URL") or dotenv_values(".env").get("DATABASE_URL")
    if not dsn or urlsplit(dsn).hostname not in ("127.0.0.1", "localhost", "::1") or urlsplit(dsn).query:
        raise RuntimeError("Требуется локальная DATABASE_URL без параметров")
    conn = await asyncpg.connect(dsn)
    try:
        async with conn.transaction():
            await conn.execute("""
                SET LOCAL search_path TO pg_temp;
                CREATE TEMP TABLE bot_tables(id int, project_id int, name text) ON COMMIT DROP;
                CREATE TEMP TABLE bot_table_columns(id int, table_id int, name text,
                    settings jsonb, position int) ON COMMIT DROP;
                CREATE TEMP TABLE bot_table_rows(id serial, table_id int, row_index int, data jsonb) ON COMMIT DROP;
                INSERT INTO bot_tables VALUES (1,101,'agent_state'),(2,101,'agent_history');
                INSERT INTO bot_table_columns
                SELECT id*10+1,id,'A','{"displayName":"telegram_id"}',1 FROM bot_tables;
                INSERT INTO bot_table_columns
                SELECT id*10+2,id,'B','{"displayName":"payload"}',2 FROM bot_tables;
            """)
            @asynccontextmanager
            async def acquire():
                """Один сеанс PostgreSQL видит только тестовые объекты."""
                yield conn

            with patch.dict(os.environ, dict(PATH=os.environ["PATH"], BOT_TOKEN="999999:local_transport", PROJECT_ID="101",
                                             PYTHON_DOTENV_DISABLED="1"), clear=True):
                runtime = Runtime(Path(__file__).resolve().parents[2] / "bot.py", None)
                bot = runtime.bot
                bot.db_pool = SimpleNamespace(acquire=acquire)
                bot.handle_callback_storage_restore = AsyncMock()
                for uid, version in [(42, 1), (52, 1), (42, 2)]:
                    event = SimpleNamespace(from_user=SimpleNamespace(id=uid))
                    profile = payload(uid, "state", {"model": f"profile{version}"})
                    history = payload(uid, "history", [f"chat{version}"])
                    bot.init_all_user_vars = AsyncMock(return_value=dict(agent_owner=str(uid),
                        agent_blob_state=profile, agent_blob_history=history))
                    await bot.handle_callback_storage_upsert_state(event)
                    await bot.handle_callback_storage_read_state(event)
                    assert bot.user_data[uid]["agent_saved_state"] == [dict(A=str(uid), B=profile)]
                    assert bot.user_data[uid]["agent_saved_history"] == [dict(A=str(uid), B=history)]
                    graph = json.loads(Path(__file__).resolve().parents[2].joinpath("project.json").read_text("utf8"))
                    source = next(n["data"]["code"] for s in graph["sheets"] for n in s["nodes"] if n["id"] == "storage_restore")
                    scope = dict(user_id=uid, dp=bot.dp, user_data=bot.user_data[uid])
                    bot.dp.workflow_data["agent_sessions"] = {uid: {"chat_id":uid}}
                    exec("async def restore():\n" + "\n".join("    " + line for line in source.splitlines()), scope)
                    await scope["restore"]()
                    assert runtime.session(uid)["model"] == f"profile{version}"
                    assert runtime.session(uid)["history"] == [f"chat{version}"]
                assert await conn.fetchval("SELECT count(*) FROM bot_table_rows") == 4
                print("PostgreSQL: 2 пользователя, 2 таблицы, повторный upsert без дубликатов")
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
