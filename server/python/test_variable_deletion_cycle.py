"""@fileoverview Остановка бота, удаление из панели и повторный запуск с настоящим Redis."""
import asyncio
import json
from types import SimpleNamespace
from unittest.mock import patch

from demand_handoff import commit_direct, transfer_direct
from demand_poller_lease import PollingLease
from demand_state import DemandState
from variable_deletion_cycle_support import CycleSupport


class VariableDeletionCycle(CycleSupport):
    """Проверяет восстановление через команды воркера без подключения к Telegram."""

    async def stopped_bot(self):
        """Сохраняет ответы двух контактов, общую переменную и состояние диалога."""
        data = await self.start()
        self.fsm_data = f'fsm:data:{self.token_id}:123'
        self.fsm_state = f'fsm:state:{self.token_id}:123'
        payload = json.dumps({'city': 'Омск', 'page': 3}, ensure_ascii=False)
        await self.queue.redis.setex(self.fsm_data, 3600, payload)
        await self.queue.redis.setex(self.fsm_state, 3600, 'dialog')
        data[0] = {'common': 1}
        data[123] = {'city': 'Омск', 'age': 25, '__fsm_data__': payload, '__fsm_state__': 'dialog'}
        data[456] = {'city': 'Казань'}
        await self.stop()
        before = SimpleNamespace(user_data={})
        await self.state.load_into(before)
        self.assertEqual(before.user_data[123]['city'], 'Омск')

    async def test_delete_key_after_stop_and_reenter(self):
        """Удалённый ключ не возвращается, но новый ответ по тому же ключу сохраняется."""
        await self.stopped_bot()
        await self.delete(key='city')
        data = await self.start()
        self.assertNotIn('city', data[123])
        self.assertEqual(data[123]['age'], 25)
        self.assertEqual(data[456], {'city': 'Казань'})
        self.assertEqual(json.loads(data[123]['__fsm_data__']), {'page': 3})
        self.assertEqual(json.loads(await self.queue.redis.get(self.fsm_data)), {'page': 3})
        self.assertGreater(await self.queue.redis.ttl(self.fsm_data), 0)
        data[123]['city'] = 'Тула'
        await self.stop()
        self.assertEqual((await self.start())[123]['city'], 'Тула')

    async def test_delete_all_variables_after_stop(self):
        """Убирает все ответы одного пользователя без сброса его текущего шага."""
        await self.stopped_bot()
        await self.delete(key=None, deletedKeys=['city', 'age'])
        data = await self.start()
        self.assertNotIn('city', data[123])
        self.assertNotIn('age', data[123])
        self.assertEqual(data[123]['__fsm_state__'], 'dialog')
        self.assertEqual(await self.queue.redis.get(self.fsm_state), 'dialog')
        self.assertNotIn('city', json.loads(data[123]['__fsm_data__']))
        self.assertEqual(data[456]['city'], 'Казань')

    async def test_delete_contact_after_stop(self):
        """Удаляет также состояние диалога, не затрагивая соседнего бота и другие контакты."""
        await self.stopped_bot()
        other = DemandState(self.queue, self.project_id, self.token_id + 1)
        self.extra_states.append(other)
        await other.save(SimpleNamespace(user_data={123: {'city': 'Москва'}}))
        await self.delete()
        self.assertEqual(await self.start(), {0: {'common': 1}, 456: {'city': 'Казань'}})
        self.assertFalse(await self.queue.redis.exists(self.fsm_data, self.fsm_state))
        target = SimpleNamespace(user_data={})
        await other.load_into(target)
        self.assertEqual(target.user_data[123]['city'], 'Москва')

    async def test_delete_audience_after_stop(self):
        """Очистка базы бота сохраняет только общие переменные."""
        await self.stopped_bot()
        await self.delete(user_id='*')
        self.assertEqual(await self.start(), {0: {'common': 1}})
        self.assertFalse(await self.queue.redis.exists(self.fsm_data, self.fsm_state))

    async def test_delete_before_migrating_shared_worker_snapshot(self):
        """Удаление в реальном проекте действует при первом запуске со снимком общей группы."""
        old = DemandState(self.queue, 0, self.token_id)
        self.extra_states.append(old)
        await old.save(SimpleNamespace(user_data={123: {'city': 'Омск', 'age': 25}, 456: {'age': 39}}))
        await self.delete(key='city')
        await self.assert_marked(old)
        # Переданный идентификатор проекта важнее устаревшей переменной окружения.
        data = await self.start(env_project=self.project_id + 1)
        self.assertEqual(data, {123: {'age': 25}, 456: {'age': 39}})
        self.assertFalse(await self.queue.redis.exists(old.key, old.deletions))
        await self.stop()
        self.assertEqual((await self.start())[123], {'age': 25})

    async def test_delete_from_legacy_groups_using_environment(self):
        """Старый формат запуска без project_id получает проект из окружения бота."""
        for group in (-self.project_id, 581):
            with self.subTest(group=group), patch('worker.PROJECT_ID', group):
                old = DemandState(self.queue, group, self.token_id)
                self.extra_states.append(old)
                await old.save(SimpleNamespace(user_data={123: {'age': 25}, 456: {'age': 39}}))
                await self.delete(ownerId=581)
                await self.assert_marked(old)
                self.assertEqual(await self.start(env_only=True), {456: {'age': 39}})
                self.assertFalse(await self.queue.redis.exists(old.key, old.deletions))
                await self.stop()
                await self.state.clear()

    async def test_delete_before_switch_to_direct(self):
        """Перенос снимка из сна в постоянный режим не возвращает удалённый ответ."""
        await self.stopped_bot()
        await self.delete(key='city')
        ctx = SimpleNamespace(token=self.token, token_id=self.token_id,
                              project_id=self.project_id, env={'REDIS_URL': self.url})
        lease = PollingLease(self.queue.redis, self.token)
        await lease.acquire()
        self.addAsyncCleanup(lease.release)
        target = SimpleNamespace(user_data={})
        await transfer_direct(ctx, target, lease.owner)
        self.assertNotIn('city', target.user_data[123])
        self.assertEqual(target.user_data[123]['age'], 25)
        await commit_direct(ctx)
        self.assertFalse(await self.queue.redis.exists(self.state.key, self.state.deletions))

    async def test_concurrent_delete_and_ack_before_stop(self):
        """Вставляет удаление точно перед фиксацией уже подготовленного снимка и ACK."""
        data = await self.start()
        data[123] = {'city': 'Омск', 'age': 25}
        await self.stop()
        data = await self.start()
        data[123]['age'] = 26
        self.update_id += 1
        await self.queue.enqueue([{'update_id': self.update_id}])
        ctx = self.worker.bots[self.token_id]
        redis = ctx.demand.queue.redis
        execute = redis.eval
        deleted = asyncio.Event()

        async def interleave(script, *args, **kwargs):
            """Пропускает реальное удаление через второе соединение перед записью."""
            if not deleted.is_set() and 'HDEL' in script:
                await self.delete(key='city')
                deleted.set()
            return await execute(script, *args, **kwargs)

        with patch.object(redis, 'eval', interleave):
            await ctx.demand.state.save_and_ack(ctx.module, self.update_id)
        self.assertTrue(deleted.is_set())
        self.assertIsNone(await self.queue.peek())
        await self.stop()
        self.assertEqual((await self.start())[123], {'age': 26})
