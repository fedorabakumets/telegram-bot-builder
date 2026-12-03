"""@fileoverview Проверяет параметры сгенерированных HTTP-обработчиков на транспорте без сети."""

import ast
import asyncio
import json
import logging
import sys
from datetime import timezone
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import AsyncMock
from urllib.parse import parse_qsl, urlsplit


class Transport:
    """Записывает точный адрес запроса и отвечает одной из трёх страниц тестовых данных."""

    calls = []
    urls = []
    status = 200

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return False

    def get(self, url, *, headers, **options):
        self.urls.append(url)
        self.calls.append((dict(parse_qsl(urlsplit(url).query, keep_blank_values=True)), headers or {}))
        return self

    async def json(self, **options):
        return {'count': 3, 'items': [1]}


def handlers_from_project(source, namespace, extra_handlers=()):
    """Загружает подстановку, тестовые HTTP-обработчики и указанные продолжения сценария."""
    nodes = []
    for node in ast.parse(source).body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and (
            node.name in ('replace_variables_in_text', '_http_request_fields', '_http_query_url', '_http_path_url')
            or node.name.startswith('handle_callback_wire') or node.name in extra_handlers
        ):
            node.decorator_list = []
            nodes.append(node)
    exec(compile(ast.Module(body=nodes, type_ignores=[]), '<http>', 'exec'), namespace)


def run():
    """Сверяет значения, которые дошли до одиночного и пакетного транспорта."""
    phrase = 'first "quoted" line\nsecond & third'
    title = 'Two "words"'
    options = {'enabled': False, 'labels': [title, 'β']}
    row = {'title': title, 'flag': False, 'extra': options}
    variables = {'name': 'note', 'phrase': phrase, 'title': title, 'flag': False, 'payload': options, 'rows': [row],
                 'saved_query': json.dumps({'nested': options}, ensure_ascii=False)}
    sys.modules['pytz'] = SimpleNamespace(timezone=lambda name: timezone.utc)
    sys.modules['aiohttp'] = SimpleNamespace(
        TCPConnector=lambda **kwargs: None, ClientSession=lambda **kwargs: Transport(),
        ClientTimeout=lambda **kwargs: None,
    )
    namespace = {
        'asyncio': asyncio, 'logging': logging, 'user_data': {},
        'types': SimpleNamespace(CallbackQuery=object), 'FSMContext': object,
        'init_user_variables': AsyncMock(), 'init_all_user_vars': AsyncMock(return_value=variables),
        'set_user_var': AsyncMock(),
    }
    if sys.argv[1:2] == ['outlets']:
        namespace['types'].Message = object
        namespace['CommandObject'] = object
    handlers_from_project(sys.stdin.buffer.read().decode('utf-8'), namespace, sys.argv[2:])
    callback = SimpleNamespace(from_user=SimpleNamespace(id=1), answer=AsyncMock())
    if sys.argv[1:2] == ['outlets']:
        from http_request_outlets_scenario import check_http_outlets
        check_http_outlets(namespace, callback, Transport)
        return
    if sys.argv[1:2] == ['status']:
        from http_request_status_scenario import check_status_routing
        check_status_routing(namespace, callback, Transport)
        return
    if sys.argv[1:] == ['token']:
        from http_request_token_scenario import check_token
        check_token(namespace, callback, variables, Transport)
        return
    if sys.argv[1:] == ['dots']:
        variables.update(candidate='..', suffix='.', orders=[{'code': v} for v in ('.', '.well-known', '..', 'prefix..', '%2E%2E')])
        with TestCase().assertLogs(level='WARNING') as messages:
            for name in ('0', '1', '2', 'batch', 'legacy', 'encoded'):
                asyncio.run(namespace['handle_callback_wire_dots_' + name](callback))
        assert sum('недопустимый сегмент' in line for line in messages.output) == 6, messages.output
        prefix = 'https://example.test/items/'
        assert Transport.urls == [prefix + v for v in ('.well-known/status', 'prefix../status', '%252E%252E/status', '../file.txt')], Transport.urls
        return
    if sys.argv[1:] == ['paths']:
        variables.update(sku='SKU:17/A?b#c', oldpath='d/e', orders=[{'code': 'SKU:18/A'}, {'code': 'SKU:19#B'}])
        for name in ('literal', 'dynamic', 'batch_path', 'missing', 'stale', 'legacy_path', 'adjacent'):
            asyncio.run(namespace['handle_callback_wire_' + name](callback))
        assert Transport.urls == [
            'https://example.test/bot42:TEST_ONLY/sendMessage',
            'https://example.test/items/SKU:17%2FA%3Fb%23c?same=SKU:17/A?b#c',
            'https://example.test/items/SKU:18%2FA?same=SKU:18/A',
            'https://example.test/items/SKU:19%23B?same=SKU:19#B',
            'https://example.test/items/{missing_http_path_test}',
            'https://example.test/moved/d/e',
            'https://example.test/legacy/d/e?same=d/e',
            'https://example.test/d/e/v-d%2Fe%20d%2Fe',
        ], Transport.urls
        return
    for name in ('single', 'batch', 'legacy', 'references', 'pages', 'fragment'):
        asyncio.run(namespace['handle_callback_wire_' + name](callback))
    assert len(Transport.calls) == 8, Transport.calls
    for query, headers in Transport.calls[:2]:
        assert query.get('note') == phrase, query
        assert query['flag'] == 'false' and query['zero'] == '0', query
        assert query['duplicate'] == 'last' and query['base'] == 'original', query
        assert json.loads(query['options']) == options, query
        assert json.loads(query['nested']) == {'title': title}, query
        assert headers.get('X-note') == title, headers
        assert headers['X-Flag'] == 'false' and headers['X-Count'] == '0', headers
        assert json.loads(headers['X-Options']) == options, headers
    query, headers = Transport.calls[1]
    assert query['batch-flag'] == 'false' and headers['X-Row'] == title, (query, headers)
    assert json.loads(query['batch-extra']) == options, query
    query, headers = Transport.calls[2]
    assert json.loads(query['literal']) == [False, 0] and query['unresolved'] == '{missing}', query
    assert query['fromList'] == title and headers == {'X-Flag': 'false', 'X-Empty': ''}, (query, headers)
    query, headers = Transport.calls[3]
    assert json.loads(query['nested']) == options and headers == {'X-Flag': 'false'}, (query, headers)
    assert all(urlsplit(url).fragment == 'local?state=1' for url in Transport.urls[:4]), Transport.urls
    assert Transport.calls[0][0]['access'] == 'test/value' and 'access' not in Transport.calls[1][0], Transport.calls[:2]
    original = 'https://example.test/items?tag=a&flag&lim%69t=1&q=a%20b&tag=b&%6Fffset=0'
    assert Transport.urls[4] == original + '&filter=A%26B&offset=0&access=test%2Fvalue#panel?tab=1', Transport.urls[4]
    filtered = 'https://example.test/items?tag=a&flag&q=a%20b&tag=b&filter=A%26B&access=test%2Fvalue'
    assert Transport.urls[5:7] == [filtered + f'&limit=1&offset={i}#panel?tab=1' for i in (1, 2)], Transport.urls[5:7]
    assert Transport.urls[7] == 'https://example.test/items?access=test%2Fvalue#panel?x', Transport.urls[7]


if __name__ == '__main__':
    run()
