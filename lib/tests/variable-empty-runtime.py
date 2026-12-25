"""@fileoverview Проверка пустой строки в памяти, подстановках и записи ответа."""
import ast
import asyncio
import logging
import sys
from unittest.mock import AsyncMock

source = ast.parse(sys.stdin.read())
names = {"init_all_user_vars", "set_user_var", "_persist_user_var"}
functions = [fn for fn in source.body if isinstance(fn, ast.AsyncFunctionDef) and fn.name in names]


async def check():
    """Проверяет последовательную запись без восстановления прежнего вложенного значения."""
    writes = []

    async def write(uid, key, value):
        """Имитирует задержку базы, чтобы выявить преждевременный возврат из обработчика."""
        await asyncio.sleep(0)
        writes.append((uid, key, value))
        return True

    scope = dict(user_data={1: {"profile": {"city": "Казань"}}, 0: {"city": "Тула"}},
                 db_pool=None, BOT_TOKEN="", PROJECT_ID=12, TOKEN_ID=7, logging=logging, asyncio=asyncio,
                 update_user_data_in_db=write, _refresh_bot_tables_cache=AsyncMock(), _bot_tables_cache={})
    exec(compile(ast.Module(body=functions, type_ignores=[]), "bot.py", "exec"), scope)
    for key in ("city", "profile.city"):
        await scope["set_user_var"](1, key, "")
        assert writes[-1] == (1, key, "")
    values = await scope["init_all_user_vars"](1)
    assert values["city"] == values["profile.city"] == ""
    assert scope["user_data"][0]["city"] == "Тула"
    print("OK")


asyncio.run(check())
