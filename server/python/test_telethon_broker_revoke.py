"""@fileoverview Подтверждённое завершение тестовых авторизаций без сетевых обращений."""
import unittest
from types import SimpleNamespace

from telethon.errors import FreshResetAuthorisationForbiddenError
from telethon.tl.functions.account import GetAuthorizationsRequest, ResetAuthorizationRequest
from telethon.tl.functions.auth import ResetAuthorizationsRequest
from telethon_broker_admission import BrokerError
from telethon_broker_authorization_ids import authorization_id
from telethon_broker_revoke_authorizations import revoke_authorizations, revoke_active_authorizations
from telethon_broker_clients import TelethonClientBroker


class Client:
    """Разделяет безопасное чтение и счётчик искусственных отзывов авторизации."""

    def __init__(self):
        """Готовит текущий и один чужой сеанс без настоящих ключей."""
        self.sessions = [SimpleNamespace(current=True, hash=0), SimpleNamespace(current=False, hash=123)]
        self.mutations = []
        self.error = None

    async def __call__(self, request):
        """Возвращает только синтетический результат соответствующего запроса."""
        if isinstance(request, GetAuthorizationsRequest):
            return SimpleNamespace(authorizations=self.sessions)
        if self.error:
            raise self.error
        self.mutations.append(request)
        return True


class RevokeTests(unittest.IsolatedAsyncioTestCase):
    """Проверяет защиту текущего ключа и отсутствие скрытых подключений."""

    async def test_one_resolves_opaque_id_and_uses_correct_hash(self):
        """В Telegram передаётся серверный хеш только выбранного чужого сеанса."""
        client = Client()
        result = await revoke_authorizations(client, '6', 'one', authorization_id('6', 123))
        self.assertEqual(result, {'success': True})
        self.assertIsInstance(client.mutations[0], ResetAuthorizationRequest)
        self.assertEqual(client.mutations[0].hash, 123)

    async def test_current_stale_and_other_account_ids_never_revoke(self):
        """Поддельные и устаревшие идентификаторы не позволяют затронуть текущий сеанс."""
        client = Client()
        for handle in (authorization_id('6', 0), authorization_id('7', 123), 'f' * 64):
            with self.subTest(handle=handle), self.assertRaises(BrokerError):
                await revoke_authorizations(client, '6', 'one', handle)
        self.assertEqual(client.mutations, [])

    async def test_bulk_uses_dedicated_except_current_method(self):
        """Массовое действие выполняется штатным методом Telegram, сохраняющим текущий ключ."""
        client = Client()
        await revoke_authorizations(client, '6', 'all', None)
        self.assertEqual(len(client.mutations), 1)
        self.assertIsInstance(client.mutations[0], ResetAuthorizationsRequest)

    async def test_requires_unambiguous_current_and_propagates_fresh_limit(self):
        """Не выполняет отзыв без текущего сеанса и объясняет ограничение первых суток."""
        client = Client()
        client.sessions = []
        with self.assertRaises(BrokerError):
            await revoke_authorizations(client, '6', 'all', None)
        self.assertEqual(client.mutations, [])
        client = Client(); client.error = FreshResetAuthorisationForbiddenError(None)
        with self.assertRaises(BrokerError) as caught:
            await revoke_authorizations(client, '6', 'all', None)
        self.assertEqual(caught.exception.code, 'FRESH_RESET_AUTHORISATION_FORBIDDEN')

    async def test_inactive_never_creates_client(self):
        """Остановленный брокер не подключается ради отзыва чужих авторизаций."""
        opened = []
        broker = TelethonClientBroker(lambda _config: opened.append(True))
        with self.assertRaises(BrokerError):
            await revoke_active_authorizations(broker, '6', 'all')
        self.assertEqual(opened, [])


if __name__ == '__main__':
    unittest.main()
