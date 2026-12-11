"""@fileoverview Проверка URL и заголовков в момент вызова транспорта сгенерированной HTTP-ноды."""
import asyncio
import json
import logging
import sys
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock


class RequestCaptured(BaseException):
    """Завершает тестовый вызов после подготовки запроса, до чтения ответа."""


def capture(url, *, headers, **options):
    """Передаёт тесту точный URL и заголовки, полученные транспортом."""
    raise RequestCaptured({"url": url, "headers": headers or {}})


async def run(codes):
    """Вызывает каждый сгенерированный обработчик с локальной заменой HTTP-транспорта."""
    transport = MagicMock()
    session = MagicMock()
    session.get.side_effect = capture
    transport.ClientSession.return_value.__aenter__.return_value = session
    sys.modules["aiohttp"] = transport
    results = []
    for code in codes:
        scope = {
            "dp": SimpleNamespace(callback_query=lambda predicate: lambda handler: handler),
            "types": SimpleNamespace(CallbackQuery=object),
            "FSMContext": object,
            "init_user_variables": AsyncMock(),
            "init_all_user_vars": AsyncMock(return_value={}),
            "replace_variables_in_text": lambda value, variables, filters: value,
            "logging": logging,
        }
        exec(compile(code, "<тест HTTP-ноды>", "exec"), scope)
        callback = SimpleNamespace(from_user=SimpleNamespace(id=1), answer=AsyncMock())
        try:
            await scope["handle_callback_request"](callback)
        except RequestCaptured as result:
            results.append(result.args[0])
        else:
            raise AssertionError("Сгенерированный обработчик не вызвал HTTP-транспорт")
    return results


if __name__ == "__main__":
    print(json.dumps(asyncio.run(run(json.load(sys.stdin)))))
