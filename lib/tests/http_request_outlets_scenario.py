"""@fileoverview Исполняет граф с двумя выходами HTTP через команду и проверяет доставленные сообщения."""

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from urllib.parse import urlsplit


def check_http_outlets(namespace, callback, transport):
    """Исполняет сгенерированные обработчики, подменяя только транспорт, хранилище и Telegram."""
    variables = {}
    sent = []
    requests = []
    actor = SimpleNamespace(id=1, username='tester', first_name='Тест', last_name='Проверка')
    message = SimpleNamespace(from_user=actor, chat=SimpleNamespace(id=1))
    callback.from_user, callback.message, callback._is_fake = actor, message, True
    status, fault = 200, None

    def respond(session, url, *, allow_redirects, **options):
        """Возвращает точный статус либо обрывает запрос до получения заголовков."""
        address = urlsplit(url)
        requests.append((address.hostname, address.path, allow_redirects))
        if status == 0:
            raise TimeoutError('Тестовый таймаут')
        session.status = status
        return session

    async def read_body(session, **options):
        """Имитирует пустой ответ 204 или исключение после уже полученного HTTP-статуса."""
        if fault == 'read':
            raise ValueError('Не удалось прочитать тело')
        return None if session.status == 204 else {'code': session.status}

    async def close(session, *exception):
        """Имитирует транспортную ошибку при выходе из контекстного менеджера ответа."""
        if fault == 'close':
            raise OSError('Не удалось завершить чтение ответа')
        return False

    async def save(user_id, key, value):
        """Хранит результаты запроса так, чтобы проверять состояние до отправки сообщения."""
        assert user_id == 1
        variables[key] = value

    async def send(user_id, text, **options):
        """Записывает результат работы настоящего обработчика сообщения в выбранной ветке."""
        assert user_id == 1
        sent.append((text, variables['wire_status']))

    namespace.update(bot=SimpleNamespace(send_message=send), capture_message_context=AsyncMock(), set_user_var=save)
    namespace['user_data'][1] = variables
    namespace['init_all_user_vars'] = AsyncMock(side_effect=lambda user_id: dict(variables))

    def verify(entry, code, outlet, error=None):
        """Проверяет ровно один запрос, сохранённый код и достижимость лишь выбранной цели."""
        nonlocal status, fault
        status, fault = code, error
        sent.clear()
        requests.clear()
        variables.update(wire_status='предыдущее значение', response='предыдущее тело', items=[{}])
        if entry == 'split':
            asyncio.run(namespace['command_trigger_wire_probe_handler'](message, SimpleNamespace(args=None)))
        else:
            asyncio.run(namespace['handle_callback_wire_' + entry](callback))
        saved = 'предыдущее значение' if entry in ('no_status', 'batch') else str(code)
        assert requests == [('routing.test', '/' + entry, False)], (entry, code, requests)
        assert variables['wire_status'] == saved, (entry, code, variables)
        assert sent == ([(outlet, saved)] if outlet else []), (entry, code, fault, sent)
        if code in (0, 204) or fault == 'read':
            assert variables['response'] is None, (entry, code, variables)

    success, failure = 'Выход успеха', 'Выход ошибки'
    with patch.object(transport, 'get', respond), patch.object(transport, 'json', read_body), patch.object(transport, '__aexit__', close):
        for code in (200, 201, 204, 299):
            verify('split', code, success)
        for code in (199, 300, 302, 400, 401, 500, 503, 0):
            verify('split', code, failure)
        verify('split', 200, failure, 'read')
        verify('split', 201, failure, 'close')
        for entry in ('no_success', 'deleted_success'):
            verify(entry, 201, None)
            verify(entry, 401, failure)
        for entry in ('no_failure', 'deleted_failure'):
            verify(entry, 201, success)
            verify(entry, 401, None)
        for entry in ('legacy', 'after'):
            for code in (201, 302, 401, 0):
                verify(entry, code, success)
        verify('no_status', 204, success)
        verify('no_status', 503, failure)
        verify('batch', 503, success)
