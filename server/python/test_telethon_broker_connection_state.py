"""@fileoverview Проверка чтения IP без запуска сессии, гонок отключения и кэша."""
import asyncio
import unittest
from unittest.mock import AsyncMock, patch

from telethon.errors import AuthKeyUnregisteredError, FloodWaitError
from telethon_broker_clients import TelethonClientBroker
from test_telethon_broker_clients import FakeClient, client_is_open
INFO = {"state": "active", "ip": "203.0.113.8", "checkedAt": "2026-12-13T00:00:00Z", "source": "telegram"}

class ConnectionStateTest(unittest.IsolatedAsyncioTestCase):
    """Проверяет только синтетические клиенты без сетевого доступа."""
    async def asyncSetUp(self):
        """Готовит клиент, фабрику и изолированный счётчик чтения Telegram."""
        self.client = FakeClient()
        self.factory_calls = 0
        def factory(_config):
            """Считает создания клиента для обнаружения скрытого подключения."""
            self.factory_calls += 1
            return self.client
        self.broker = TelethonClientBroker(factory)
        self.reader = AsyncMock(return_value=dict(INFO))
        self.patch = patch('telethon_broker_connection_state.read_connection_info', self.reader)
        self.patch.start()
    async def asyncTearDown(self):
        """Закрывает синтетические подключения и восстанавливает подмену."""
        await self.broker.close()
        self.patch.stop()
    async def activate(self):
        """Создаёт единственное соединение обычной операцией брокера."""
        await self.broker.execute('a', 'session', 'config', None, client_is_open)
    async def test_inactive_never_creates_client(self):
        """Не запускает клиента, если сессии нет или её остановили."""
        self.assertEqual((await self.broker.connection_info('a'))['state'], 'inactive')
        self.assertEqual(self.factory_calls, 0)
        await self.activate()
        await self.broker.disconnect('a')
        self.assertEqual((await self.broker.connection_info('a'))['state'], 'inactive')
        self.assertEqual(self.client.opens, 1)
        self.reader.assert_not_awaited()

    async def test_disconnected_entry_never_reconnects(self):
        """Не восстанавливает потерянное соединение ради адреса."""
        await self.activate()
        self.client.connected = False
        self.assertEqual((await self.broker.connection_info('a'))['state'], 'inactive')
        self.assertEqual(self.client.opens, 1)
        self.reader.assert_not_awaited()

    async def test_cache_parallel_reads_refresh_and_expiry(self):
        """Объединяет параллельные чтения, поддерживает обновление и срок кэша."""
        await self.activate()
        results = await asyncio.gather(*(self.broker.connection_info('a') for _ in range(5)))
        self.assertEqual(results, [INFO] * 5)
        self.assertEqual(self.reader.await_count, 1)
        await self.broker.connection_info('a', refresh=True)
        self.assertEqual(self.reader.await_count, 2)
        entry, _, value = self.broker.connection_snapshots['a']
        self.broker.connection_snapshots['a'] = (entry, 0, value)
        await self.broker.connection_info('a')
        self.assertEqual(self.reader.await_count, 3)
        self.assertEqual(self.client.opens, 1)

    async def test_disconnect_waits_for_reading(self):
        """Отключение ждёт запрос IP и удаляет снимок без повторного запуска."""
        await self.activate()
        started, release = asyncio.Event(), asyncio.Event()
        async def read(_client):
            """Держит запрос IP до разрешения теста."""
            started.set()
            await release.wait()
            return dict(INFO)
        self.reader.side_effect = read
        reading = asyncio.create_task(self.broker.connection_info('a'))
        await started.wait()
        closing = asyncio.create_task(self.broker.disconnect('a'))
        await asyncio.sleep(0)
        self.assertFalse(closing.done())
        release.set()
        self.assertEqual((await reading)['state'], 'inactive')
        self.assertTrue(await closing)
        self.assertNotIn('a', self.broker.connection_snapshots)

    async def test_cancellation_releases_active_operation(self):
        """Отмена запроса не оставляет блокировку и счётчик использования."""
        await self.activate()
        started = asyncio.Event()
        async def read(_client):
            """Имитирует отменяемый длительный запрос Telegram."""
            started.set()
            await asyncio.Event().wait()
        self.reader.side_effect = read
        reading = asyncio.create_task(self.broker.connection_info('a'))
        await started.wait()
        reading.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await reading
        self.assertEqual(self.broker.by_account['a'].users, 0)
        self.assertTrue(await self.broker.disconnect('a'))

    async def test_authorization_failure_invalidates_and_closes(self):
        """Отозванный ключ закрывается и не возвращает прежний IP."""
        await self.activate()
        self.reader.side_effect = AuthKeyUnregisteredError(None)
        with self.assertRaises(AuthKeyUnregisteredError):
            await self.broker.connection_info('a')
        self.assertEqual(self.client.closes, 1)
        self.assertEqual((await self.broker.connection_info('a'))['state'], 'inactive')

    async def test_parallel_authorization_failure_closes_last_reader(self):
        """Последний запрос IP закрывает ключ, отозванный параллельной обычной операцией."""
        await self.activate()
        working, reading, fail, finish = (asyncio.Event() for _ in range(4))
        async def operation(_client):
            """Отзывает ключ после запуска параллельного чтения IP."""
            working.set()
            await fail.wait()
            raise AuthKeyUnregisteredError(None)
        async def read(_client):
            """Завершается после того, как другая операция пометила ключ отозванным."""
            reading.set()
            await finish.wait()
            return dict(INFO)
        self.reader.side_effect = read
        task = asyncio.create_task(self.broker.execute('a', 'session', 'config', None, operation))
        await working.wait()
        query = asyncio.create_task(self.broker.connection_info('a'))
        await reading.wait()
        fail.set()
        with self.assertRaises(AuthKeyUnregisteredError):
            await task
        finish.set()
        self.assertEqual((await query)['state'], 'inactive')
        self.assertEqual(self.client.closes, 1)

    async def test_flood_wait_and_generic_failure(self):
        """Учитывает FloodWait, а отказ определения IP не закрывает рабочую сессию."""
        await self.activate()
        self.reader.side_effect = RuntimeError('непубличная ошибка')
        value = await self.broker.connection_info('a')
        self.assertEqual(value['state'], 'unavailable')
        self.assertTrue(self.client.connected)
        self.reader.side_effect = FloodWaitError(None, capture=20)
        with self.assertRaises(FloodWaitError):
            await self.broker.connection_info('a', refresh=True)
        self.assertGreater(self.broker.by_account['a'].cooldown_until, asyncio.get_running_loop().time())

if __name__ == '__main__':
    unittest.main()
