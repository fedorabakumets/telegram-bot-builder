# @fileoverview Проверяет остановку сгенерированного узла code при ошибке и таймауте.
import asyncio
import logging
import os
import re
import sys
from contextlib import asynccontextmanager
from types import SimpleNamespace


class Dispatcher:
    """Подменяет регистрацию обработчиков без запуска Telegram."""

    def callback_query(self, *_args):
        """Возвращает обработчик без изменения."""
        return lambda handler: handler


dp = Dispatcher()
types = SimpleNamespace(CallbackQuery=object)
FSMContext = object
user_data = {1: {'payment': 6776}}
saved, transitions = [], []


async def init_all_user_vars(user_id):
    """Возвращает сохранённые результаты предыдущего сравнения."""
    return dict(user_data[user_id])


async def set_user_var(user_id, key, value):
    """Запоминает запись результата текущего узла."""
    saved.append((key, value))
    user_data[user_id][key] = value


@asynccontextmanager
async def _scoped_user_lock(*_args):
    """Предоставляет изолированное выполнение без внешнего хранилища."""
    yield


async def handle_callback_result(_query, state=None):
    """Фиксирует переход к форматированию результата."""
    transitions.append(True)


async def answer():
    """Подтверждает синтетический callback без сети."""
    pass


class Client:
    """Воспроизводит ошибку брокера, таймаут и успешный запрос."""

    mode = 'error'

    async def ensure_event_subscription(self):
        """Проверяет подписку в выбранном тестовом режиме."""
        if self.mode == 'error':
            raise RuntimeError('events_poll EVENT_CURSOR_EXPIRED409')
        if self.mode == 'timeout':
            await asyncio.sleep(10)


userbot_client = Client()
exec(compile(sys.stdin.read(), '<generated-code-node>', 'exec'), globals())
_CODE_NODE_TIMEOUT = 0.01


async def verify():
    """Проверяет отсутствие сохранения и перехода после сбоя, сохраняя успешный путь."""
    query = SimpleNamespace(from_user=SimpleNamespace(id=1), answer=answer)
    for mode, expected_error in [('error', RuntimeError), ('timeout', asyncio.TimeoutError)]:
        userbot_client.mode = mode
        try:
            await handle_callback_code1(query)
        except expected_error:
            pass
        else:
            raise AssertionError(f'Ошибка {mode} потеряна')
        assert not transitions and not saved, (transitions, saved)
        assert user_data[1]['payment'] == 6776
    userbot_client.mode = 'success'
    await handle_callback_code1(query)
    assert transitions == [True], transitions
    assert ('payment', 1234) in saved, saved
    assert user_data[1]['payment'] == 1234


asyncio.run(verify())
