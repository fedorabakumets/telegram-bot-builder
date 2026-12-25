"""@fileoverview Изоляция, однократное применение и конкуренция удалений при смене состояния."""

import json
import os
import unittest
import uuid
from types import SimpleNamespace
from unittest.mock import patch
from urllib.parse import urlparse

from demand_handoff import commit_direct, transfer_direct
from demand_queue import DemandQueue
from demand_state import DemandState, StateSerializationError
from demand_state_codec import decode_state


class DemandDeletionTest(unittest.IsolatedAsyncioTestCase):
    """Исполняет настоящий кодек и Lua на случайных ключах локального Redis."""

    async def asyncSetUp(self):
        """Изолирует очередь и владельца, не затрагивая данные запущенных ботов."""
        address = os.environ.get("DEMAND_TEST_REDIS_URL", "redis://127.0.0.1:6379/0")
        self.assertIn(urlparse(address).hostname, {"localhost", "127.0.0.1", "::1"})
        token = uuid.uuid4().int
        self.queue = DemandQueue(address, token)
        await self.queue.open()
        self.redis = self.queue.redis
        self.state = DemandState(self.queue, 10, 20)
        self.module = SimpleNamespace(user_data={123: {"city": "Москва", "age": 31}})
        self.ctx = SimpleNamespace(token=f"{token}:{uuid.uuid4().hex}", project_id=10, token_id=20,
                                   env={"REDIS_URL": address}, module=self.module, _direct_lease_owner="owner")
        self.lock = f"bot:lock:{self.ctx.token[-10:]}"

    async def asyncTearDown(self):
        """Удаляет только ключи этого теста."""
        await self.redis.delete(*self.queue.keys, self.state.key, self.state.deletions, self.lock)
        await self.queue.close()

    async def mark(self, key="city", uid="123", event=None):
        """Моделирует команду панели, возвращая её уникальный идентификатор."""
        event = event or uuid.uuid4().hex
        await self.redis.hset(self.state.deletions, json.dumps([uid, key]), event)
        return event

    async def stored(self):
        """Читает физический снимок, не применяя повторную фильтрацию при загрузке."""
        return decode_state(await self.redis.get(self.state.key), self.state.max_bytes)

    async def test_empty_snapshot_does_not_consume_new_answer(self):
        """Команда без предшествующего снимка не должна стереть следующий ввод."""
        await self.mark()
        target = SimpleNamespace(user_data={})
        await self.state.load_into(target)
        self.assertFalse(await self.redis.exists(self.state.deletions, self.state.key))
        target.user_data[123] = {"city": "Казань"}
        await self.state.save(target)
        self.assertEqual(await self.stored(), target.user_data)

    async def test_pending_before_dispatch_and_repeated_ack(self):
        """Ответ на первое сообщение после сброса не удаляется повторно при ACK."""
        await self.state.save(self.module)
        event = await self.mark()
        await self.queue.enqueue([{"update_id": 37}])
        await self.state.apply_pending(self.module)
        self.assertEqual(self.module.user_data[123], {"age": 31})
        self.module.user_data[123]["city"] = "Казань"
        await self.state.apply_pending(self.module)
        await self.state.save_and_ack(self.module, 37)
        self.assertEqual((await self.stored())[123]["city"], "Казань")
        self.assertIn(event, self.module._recent_variable_deletions)
        self.assertFalse(await self.redis.exists(self.state.deletions))
        self.assertIsNone(await self.queue.peek())

    async def test_load_compares_versions_when_same_field_is_deleted_twice(self):
        """Новая команда с тем же полем во время записи не теряется из-за равенства размера."""
        await self.state.save(self.module)
        await self.mark()
        write = self.state._write
        latest = []

        async def change(*args, **kwargs):
            """Подменяет номер команды после декодирования, перед проверкой Redis."""
            if not latest:
                latest.append(await self.mark())
            return await write(*args, **kwargs)

        with patch.object(self.state, "_write", side_effect=change) as called:
            await self.state.load_into(self.module)
        self.assertEqual(called.await_count, 2)
        self.assertIn(latest[0], self.module._recent_variable_deletions)
        self.assertEqual(await self.stored(), {123: {"age": 31}})

    async def test_direct_ownership_and_commit(self):
        """При утрате блокировки команда остаётся до переноса новым владельцем."""
        await self.state.save(self.module)
        await self.redis.set(self.lock, "owner")
        await self.mark()
        with self.assertRaises(RuntimeError):
            await self.state.load_into(self.module, self.lock, "stale")
        self.assertTrue(await self.redis.exists(self.state.deletions))
        with patch("demand_handoff.get_base_environ", return_value={}):
            await transfer_direct(self.ctx, self.module, "owner")
            await self.mark(False)
            await commit_direct(self.ctx)
        self.assertEqual(self.module.user_data, {})
        self.assertFalse(await self.redis.exists(self.state.deletions, self.state.key))

    async def test_invalid_marker_does_not_ack(self):
        """Невалидная команда не подтверждает пакет и не заменяет состояние."""
        await self.state.save(self.module)
        await self.mark(False, "0")
        await self.queue.enqueue([{"update_id": 38}])
        with self.assertRaises(StateSerializationError):
            await self.state.save_and_ack(self.module, 38)
        self.assertEqual(await self.queue.peek(), {"update_id": 38})
        self.assertTrue(await self.redis.exists(self.state.deletions))
        self.assertEqual(await self.stored(), self.module.user_data)

    async def test_direct_signal_after_read_is_reapplied_to_replaced_dictionary(self):
        """Уведомление во время переноса должно затронуть и восстановленный словарь."""
        await self.state.save(self.module)
        await self.redis.set(self.lock, "owner")
        target = self.ctx.module = SimpleNamespace(user_data={})
        execute = self.redis.eval

        async def late_delete(*args):
            """Доставляет сигнал в момент получения ответа на чтение снимка."""
            result = await execute(*args)
            target._applied_variable_deletions.add(await self.mark())
            return result

        with patch.object(self.redis, "eval", side_effect=late_delete):
            await self.state.load_into(target, self.lock, "owner")
        with patch("demand_handoff.get_base_environ", return_value={}):
            await commit_direct(self.ctx)
        self.assertEqual(target.user_data, {123: {"age": 31}})

    async def test_refresh_command_before_save_preserves_global_and_other_users(self):
        """Новый сброс того же ключа выполняется независимо от уже применённого."""
        self.module.user_data[0] = {"city": "общий"}
        self.module.user_data[456] = {"city": "Казань"}
        await self.mark()
        await self.state.apply_pending(self.module)
        self.module.user_data[123]["city"] = "Омск"
        await self.mark()
        await self.state.save(self.module)
        self.assertEqual(await self.stored(), {0: {"city": "общий"}, 123: {"age": 31}, 456: {"city": "Казань"}})
