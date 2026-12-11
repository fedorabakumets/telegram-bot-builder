"""@fileoverview Проверяет запись переменной пользователя до одиночных и параллельных HTTP-вызовов."""
import asyncio
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import AsyncMock, patch


def check_token(namespace, callback, variables, transport):
    """Запускает обработчики на локальном транспорте и проверяет изоляцию, очистку и отсутствие утечек в журнал."""
    memory = namespace['user_data']
    memory.update({0: {'captured': 'global-marker'}, 1: {'captured': 'previous'}, 2: {'captured': 'another-user'}})
    observed = []
    get = transport.get

    def observe(session, url, **options):
        """Читает память на границе запроса, до получения ответа от тестового сервера."""
        observed.append((url, dict(memory[callback.from_user.id])))
        return get(session, url, **options)

    async def current(user_id):
        """Моделирует снимок переменных текущего пользователя для очередного запуска ноды."""
        return {**variables, **memory.get(user_id, {})}

    def execute(name, state=None):
        """Возвращает только вызовы транспорта данного обработчика."""
        start = len(observed)
        asyncio.run(namespace['handle_callback_wire_token_' + name](callback, state=state))
        return observed[start:]

    transport.get = observe
    namespace['init_all_user_vars'] = current
    prefix = 'https://example.test/bot'
    with patch.dict('os.environ', {}, clear=True), TestCase().assertLogs(level='INFO') as journal:
        calls = execute('literal')
        assert calls == [(prefix + 'demo%2Flabel:local/get', {**memory[1], 'captured': 'demo/label:local'})]
        assert memory[2]['captured'] == 'another-user'
        state = SimpleNamespace(get_data=AsyncMock(return_value={'credential': 's/1?#'}))
        calls = execute('mixed', state)
        assert calls[0][0] == prefix + 'v%20s%2F1%3F%23/get' and calls[0][1]['captured'] == 'v s/1?#'
        variables.pop('credential', None)
        assert execute('mixed')[0][1]['captured'] == ''
        memory[1]['token'] = 'kept:sample'
        assert execute('legacy')[0] == (prefix + 'kept:sample/get?same=kept:sample', dict(memory[1]))
        memory[1]['captured'] = 'unchanged'
        assert execute('query')[0][1]['captured'] == execute('stale')[0][1]['captured'] == 'unchanged'
        execute('invalid')
        assert 'bot_token' not in memory[1]
        variables['orders'] = [{'credential': 'a/b', 'id': 'first'}, {'credential': 'a/b', 'id': 'second'}]
        calls = execute('batch')
        assert [x[0] for x in calls] == [prefix + 'a%2Fb/first', prefix + 'a%2Fb/second']
        assert all(x[1]['captured'] == 'a/b' for x in calls)
        variables['orders'][1]['credential'] = 'different'
        assert all(x[1]['captured'] == '' for x in execute('batch'))
        variables['orders'][1]['id'] = '..'
        calls = execute('batch')
        assert len(calls) == 1 and calls[0][1]['captured'] == 'a/b'
        variables['orders'][1] = {'id': 'second'}
        assert all(x[1]['captured'] == '' for x in execute('batch'))
        variables['orders'] = []
        memory[1]['captured'] = 'previous'
        assert not execute('batch') and memory[1]['captured'] == ''
        memory[1]['captured'] = 'previous'
        assert not execute('blocked') and memory[1]['captured'] == ''
        callback.from_user.id = 0
        execute('literal')
        assert memory[0]['captured'] == 'global-marker'
    assert all(call.args[1] not in ('captured', 'token') for call in namespace['set_user_var'].call_args_list)
    assert not any(word in line for line in journal.output for word in ('demo/label:local', 's/1?#', 'kept:sample', 'captured'))
