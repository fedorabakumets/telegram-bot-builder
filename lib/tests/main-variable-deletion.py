"""@fileoverview Исполнение слушателя удаления переменных с тестовым каналом Redis."""
import ast
import asyncio
import json
import logging
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock


async def check():
    """Проверяет удаление одного и всех ключей без изменения другого контакта."""
    source = Path(sys.argv[1]).read_text(encoding="utf-8")
    tree = ast.parse(source)
    listener = next(n for n in tree.body if getattr(n, "name", "") == "_listen_variable_deletions")
    values = {1: {"city": "Омск", "age": 20, "__fsm_state__": "step"}, 2: {"age": 30}}
    channel = MagicMock()

    async def events():
        """Передаёт два уведомления и останавливает задачу через отмену."""
        for key in ["city", None]:
            yield {"type": "message", "data": json.dumps({"userId": "1", "key": key})}
            if key:
                assert values[1] == {"age": 20, "__fsm_state__": "step"}
        raise asyncio.CancelledError()

    channel.__aenter__.return_value = SimpleNamespace(subscribe=AsyncMock(), listen=events)
    scope = dict(user_data=values, PROJECT_ID=12, TOKEN_ID=7, asyncio=asyncio, logging=logging,
                 _redis_client=SimpleNamespace(pubsub=lambda: channel))
    exec(compile(ast.Module(body=[listener], type_ignores=[]), "main.py", "exec"), scope)
    try:
        await asyncio.wait_for(scope[listener.name](), timeout=2)
    except asyncio.CancelledError:
        pass
    channel.__aenter__.return_value.subscribe.assert_awaited_once_with("variables:delete:12:7")
    assert values == {1: {"__fsm_state__": "step"}, 2: {"age": 30}}
    print("Удаление переменных из памяти проверено")


asyncio.run(check())
