"""@fileoverview Проверка подтверждения внутреннего маршрута без отзыва настоящих авторизаций."""
import unittest
from unittest.mock import AsyncMock, patch

from aiohttp.test_utils import TestClient, TestServer
from telethon_account_broker import build_app
from test_telethon_broker_clients import FakeClient


class RevokeHttpTests(unittest.IsolatedAsyncioTestCase):
    """Проверяет авторизацию сервиса и строгий контракт подтверждения."""

    async def asyncSetUp(self):
        """Поднимает только локальный тестовый HTTP-сервис с поддельной операцией."""
        self.action = AsyncMock(return_value={'success': True})
        self.patch = patch('telethon_broker_http_revoke.revoke_active_authorizations', self.action)
        self.patch.start()
        self.http = TestClient(TestServer(build_app('synthetic-secret-at-least-32-bytes',
                                                   factory=lambda _config: FakeClient())))
        await self.http.start_server()
        self.headers = {'Authorization': 'Bearer synthetic-secret-at-least-32-bytes'}

    async def asyncTearDown(self):
        """Закрывает сервер и отменяет подмену после каждого теста."""
        await self.http.close(); self.patch.stop()

    async def test_confirmation_and_service_authentication_required(self):
        """Не выполняет действие без внутренних прав и явного подтверждения."""
        for document, headers, expected in (
            ({'accountId': 6, 'scope': 'all', 'confirm': True}, {}, 401),
            ({'accountId': 6, 'scope': 'all'}, self.headers, 400),
            ({'accountId': 6, 'scope': 'all', 'confirm': 1}, self.headers, 400),
            ({'accountId': 6, 'scope': 'one', 'confirm': True, 'sessionId': '0'}, self.headers, 400),
            ({'accountId': 6, 'scope': 'all', 'confirm': True, 'sessionId': 'a' * 64}, self.headers, 400),
        ):
            response = await self.http.post('/v1/revoke-authorizations', headers=headers, json=document)
            self.assertEqual(response.status, expected)
        self.action.assert_not_awaited()

    async def test_accepts_single_confirmed_action(self):
        """Передаёт область действия ровно один раз после проверки тела."""
        response = await self.http.post('/v1/revoke-authorizations', headers=self.headers,
                                        json={'accountId': 6, 'scope': 'one', 'confirm': True, 'sessionId': 'a' * 64})
        self.assertEqual(response.status, 200)
        self.assertEqual(await response.json(), {'result': {'success': True}})
        self.assertEqual(self.action.await_count, 1)
        self.assertEqual(self.action.call_args.args[1:], ('6', 'one', 'a' * 64))


if __name__ == '__main__':
    unittest.main()
