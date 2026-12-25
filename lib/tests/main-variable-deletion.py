"""@fileoverview Исполнение слушателя удаления переменных с тестовым каналом Redis."""
import ast
import asyncio
import json
import logging
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock


def event(user_id, key, event_id):
    """Формирует сообщение с идентификатором операции и областью удаления."""
    data = {"userId": str(user_id), "key": key, "id": event_id}
    return {"type": "message", "data": json.dumps(data)}


async def check():
    """Проверяет границы удаления и однократное применение событий в памяти процесса."""
    source = Path(sys.argv[1]).read_text(encoding="utf-8")
    tree = ast.parse(source)
    names = {"_deletion_object", "_delete_user_key", "_apply_variable_deletion",
             "_listen_variable_deletions", "_delete_live_variables"}
    functions = [node for node in tree.body if getattr(node, "name", "") in names]
    assert len(functions) == len(names), "Неполная или повторная генерация слушателя"
    values = {
        0: {"common": True},
        1: {"city": "Омск", "age": 20, "__fsm_state__": "step",
            "__fsm_data__": json.dumps({"city": "Омск", "age": 20, "callback_data": "ok"})},
        2: {"profile": {"city": "Омск", "age": 32}, "profile.city": "Омск", "profile.age": 32,
            "profile.note": "другая переменная", "name": "А", "name.key": "Б"},
        3: {"user": '{"contact":{"name":"Иван","age":34}}', "user.contact.name": "Иван"},
    }
    channel = MagicMock()
    timer = MagicMock()
    # Проверяем вызов обработчика только при сбросе всех ключей пользователя.
    scope = dict(user_data=values, PROJECT_ID=12, TOKEN_ID=7, asyncio=asyncio, logging=logging,
                 _redis_client=SimpleNamespace(pubsub=lambda: channel), _applied_variable_deletions=set(),
                 _user_last_seen={0: 0, 1: 1, 2: 2}, _cancel_deleted_user_timers=timer.cancel)

    async def events():
        """Проверяет состояние между событиями и останавливает задачу через отмену."""
        yield {"type": "subscribe"}
        yield {"type": "message", "data": "bad"}
        for uid, key in [(0, False), ("*", None), (1, "__fsm_state__"), (1, True)]:
            yield event(uid, key, "bad")
        assert values[1]["city"] == "Омск" and values[1]["__fsm_state__"] == "step"
        yield event(1, "city", "one")
        assert "city" not in values[1] and "city" not in json.loads(values[1]["__fsm_data__"])
        assert scope["_applied_variable_deletions"] == {"one"}
        values[1]["city"] = "Тула"
        yield event(1, "city", "one")
        assert values[1]["city"] == "Тула"
        scope["_applied_variable_deletions"].clear()
        yield event(1, "city", "one")
        assert values[1]["city"] == "Тула"
        yield event(1, None, "reset")
        assert values[1] == {"__fsm_state__": "step", "__fsm_data__": '{"callback_data": "ok"}'}
        timer.cancel.assert_called_once_with("1")
        assert 1 in scope["_user_last_seen"]
        yield event(2, "profile.city", "child")
        assert values[2]["profile"] == {"age": 32} and "profile.city" not in values[2]
        yield event(2, "profile", "parent")
        assert "profile.age" not in values[2] and values[2]["profile.note"] == "другая переменная"
        yield event(2, "name", "scalar")
        assert values[2] == {"name.key": "Б", "profile.note": "другая переменная"}
        yield event(3, "user.contact.name", "encoded")
        assert json.loads(values[3]["user"]) == {"contact": {"age": 34}}
        values[3]["info.city"] = "Омск"
        yield {"type": "message", "data": json.dumps({"userId": "3", "key": "info",
                                                      "deletedKeys": ["info.city"], "id": "extra"})}
        assert "info.city" not in values[3]
        yield event(1, False, "delete")
        assert set(values) == {0, 2, 3} and scope["_user_last_seen"] == {0: 0, 2: 2}
        scope["_applied_variable_deletions"] = None
        yield event("*", False, "clear")
        assert values == {0: {"common": True}} and scope["_user_last_seen"] == {0: 0}
        for index in range(260):
            yield event(1, False, str(index))
        assert len(scope["_recent_variable_deletions"]) == 256
        raise asyncio.CancelledError()

    channel.__aenter__.return_value = SimpleNamespace(subscribe=AsyncMock(), listen=events)
    exec(compile(ast.Module(body=functions, type_ignores=[]), "main.py", "exec"), scope)
    try:
        await asyncio.wait_for(scope["_listen_variable_deletions"](), timeout=2)
    except asyncio.CancelledError:
        pass
    channel.__aenter__.return_value.subscribe.assert_awaited_once_with("variables:delete:12:7")
    await reconnect(scope, channel)
    print("Удаление переменных из памяти проверено")


async def reconnect(scope, channel):
    """Проверяет пропуск в прямом режиме, запоздалое событие и блокировку владельца."""
    cache = scope["user_data"]
    cache[5] = {"city": "Калуга", "age": 20}
    redis = scope["_redis_client"]
    redis.eval = AsyncMock(return_value=1)
    redis.hgetall = AsyncMock(return_value={b'["5","city"]': b"missed"})
    scope["BOT_TOKEN"] = "555:test"
    owner = None

    async def events():
        """Первая подписка не подтверждает маркеры до готовности прямого приёмника."""
        nonlocal owner
        yield {"type": "subscribe"}
        yield event(5, "age", "before")
        redis.eval.assert_not_awaited()
        owner = ("lock", "owner")
        yield {"type": "subscribe"}
        assert cache[5] == {}
        cache[5]["city"] = "Новый ответ"
        yield event(5, "city", "missed")
        assert cache[5]["city"] == "Новый ответ"
        raise asyncio.CancelledError()

    channel.__aenter__.return_value.listen = events
    try:
        await asyncio.wait_for(scope["_listen_variable_deletions"](lambda: owner), timeout=2)
    except asyncio.CancelledError:
        pass
    state = "tbb:demand:{555}:state:12:7"
    redis.hgetall.assert_awaited_once_with(state + ":deletions")
    assert redis.eval.await_args.args[1:] == (3, state, state + ":deletions", "lock", '["5","city"]', "missed", "owner")
    # Если первое подключение отложено, к моменту подписки приёмник уже мог принять ответ.
    async def delayed():
        """Первая успешная подписка после готовности прямого приёмника."""
        yield {"type": "subscribe"}
        raise asyncio.CancelledError()

    channel.__aenter__.return_value.listen = delayed
    redis.hgetall.return_value = {b'["5","city"]': b"new"}
    try:
        await asyncio.wait_for(scope["_listen_variable_deletions"](lambda: owner), timeout=2)
    except asyncio.CancelledError:
        pass
    assert cache[5] == {} and redis.hgetall.await_count == 2


asyncio.run(check())
