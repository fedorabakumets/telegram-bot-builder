"""@fileoverview Исполняет переходы сгенерированного бота по ответам HTTP без сетевых обращений."""

import asyncio
from unittest.mock import patch
from urllib.parse import urlsplit


def check_status_routing(namespace, callback, transport):
    """Сверяет фактические вызовы узлов и записанный код при ответах сервера и сбое транспорта."""
    variables = {}
    namespace['user_data'][1] = variables
    visits = []

    async def write_variable(user_id, name, value):
        """Сохраняет переменную для следующего обработчика того же пользователя."""
        assert user_id == 1
        variables[name] = value

    async def read_variables(user_id):
        """Отдаёт условию данные после завершения предыдущего HTTP-узла."""
        assert user_id == 1
        return dict(variables)

    def respond(session, url, **options):
        """Сохраняет маршрут и имитирует HTTP-ответ либо ошибку подключения."""
        address = urlsplit(url)
        assert address.hostname == 'routing.test', address
        visits.append(address.path)
        if address.path in ('/selected', '/preserved') and status == 0:
            raise TimeoutError('Тестовый таймаут')
        session.status = status if address.path in ('/selected', '/preserved') else 200
        return session

    namespace.update(set_user_var=write_variable, init_all_user_vars=read_variables)
    routes = {
        200: ['/success', '/continued'],
        401: ['/auth'],
        403: [],
        429: ['/rate'],
        418: ['/client'],
        0: ['/no_response'],
        201: ['/original'],
        503: ['/original'],
    }
    with patch.object(transport, 'get', respond):
        for status, route in routes.items():
            for entry, expected in (('selected', route), ('preserved', ['/original'])):
                visits.clear()
                variables.update(wire_status='устаревший код')
                asyncio.run(namespace['handle_callback_wire_' + entry](callback))
                assert variables['wire_status'] == str(status), (entry, status, variables)
                assert visits == ['/' + entry, *expected], (entry, status, visits)
