"""@fileoverview Изолированный запуск настоящего воркера и удаление переменных из панели через Redis."""
import asyncio
import json
import os
import secrets
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlparse

from demand_queue import DemandQueue
from demand_state import DemandState
from worker import BotWorker

ROOT = Path(__file__).resolve().parents[2]
BOT = '''"""@fileoverview Минимальный обработчик, ожидающий штатной остановки воркера."""
import asyncio
_WORKER_READY_PROTOCOL = True
_WORKER_EXTERNAL_UPDATES_PROTOCOL = True
_WORKER_EXTERNAL_UPDATES_SAFE = True
_WORKER_EXTERNAL_STATE_PROTOCOL = 1
user_data = {}
stop = asyncio.Event()
ready = False

def request_bot_stop():
    """Завершает работу главной функции, чтобы воркер сохранил состояние."""
    stop.set()

async def main():
    """Открывает тесту доступ к состоянию только после его восстановления."""
    global ready
    _worker_bot_ready()
    ready = True
    await stop.wait()
'''


async def offline_receiver(_poller):
    """Исключает внешний запрос в Telegram, сохраняя блокировку и очередь воркера."""
    await asyncio.Event().wait()


class CycleSupport(unittest.IsolatedAsyncioTestCase):
    """Создаёт временного бота и случайные ключи на локальном Redis."""

    async def asyncSetUp(self):
        """Изолирует токен, файлы, снимок и очередь от рабочих ботов и соседних тестов."""
        self.url = os.environ.get('DEMAND_TEST_REDIS_URL', 'redis://127.0.0.1:6379/0')
        if urlparse(self.url).hostname not in {'localhost', '127.0.0.1', '::1'}:
            self.fail('Для проверки цикла удаления нужен локальный Redis')
        self.telegram_id = 10**13 + secrets.randbelow(10**13)
        self.token_id = 10**9 + secrets.randbelow(10**9)
        self.project_id = 12
        self.token = f'{self.telegram_id}:{secrets.token_hex(16)}'
        self.update_id = 0
        self.bot = Path(self.enterContext(tempfile.TemporaryDirectory())) / 'bot.py'
        self.bot.write_text(BOT, encoding='utf-8')
        # Номер общей группы не является идентификатором проекта внутри неё.
        self.enterContext(patch('worker.PROJECT_ID', 0))
        self.enterContext(patch('demand_poller.DemandPoller._receive', offline_receiver))
        self.enterContext(patch('worker.emit_log'))
        self.enterContext(patch('worker.emit_system'))
        self.worker = BotWorker()
        self.queue = DemandQueue(self.url, self.telegram_id)
        await self.queue.open()
        self.state = DemandState(self.queue, self.project_id, self.token_id)
        self.extra_states = []
        self.addAsyncCleanup(self.queue.close)
        self.addAsyncCleanup(self.cleanup_keys)
        self.addAsyncCleanup(self.worker.handle_command, {'cmd': 'shutdown'})

    async def cleanup_keys(self):
        """Убирает только созданные сценарием ключи."""
        for state in self.extra_states:
            await self.queue.redis.delete(state.key, state.deletions)
        await self.queue.redis.delete(*self.queue.keys, self.state.key, self.state.deletions,
                                      f'fsm:data:{self.token_id}:123', f'fsm:state:{self.token_id}:123')

    async def start(self, *, env_only=False, env_project=None):
        """Будит бота новым событием и подтверждает его после загрузки состояния."""
        self.update_id += 1
        await self.queue.enqueue([{'update_id': self.update_id}])
        command = dict(cmd='start_bot', token_id=self.token_id, token=self.token, bot_file=str(self.bot),
                       env=dict(BOT_POLLING_MODE='ondemand', BOT_ON_DEMAND_TOKEN_IDS='',
                                REDIS_URL=self.url, PROJECT_ID=str(env_project or self.project_id)))
        if not env_only:
            command['project_id'] = self.project_id
        await self.worker.handle_command(command)
        ctx = self.worker.bots[self.token_id]
        self.extra_states.append(ctx.demand.state)
        async with asyncio.timeout(15):
            while not getattr(ctx.module, 'ready', False):
                self.assertFalse(ctx.task.done(), 'Воркер остановился до загрузки состояния')
                await asyncio.sleep(.01)
        self.assertEqual(ctx.project_id, self.project_id)
        self.assertEqual(ctx.demand.state.key, self.state.key)
        await ctx.demand.state.save_and_ack(ctx.module, self.update_id)
        self.assertIsNone(await self.queue.peek())
        return ctx.module.user_data

    async def stop(self):
        """Требует завершения сценария и записи снимка перед удалением."""
        await self.worker.handle_command({'cmd': 'stop_bot', 'token_id': self.token_id})
        self.assertNotIn(self.token_id, self.worker.bots)
        self.assertTrue(await self.queue.redis.exists(self.state.key))

    async def assert_marked(self, old):
        """Одна бессрочная отметка защищает оба формата ключа до следующего пробуждения."""
        redis = self.queue.redis
        self.assertEqual(await redis.ttl(self.state.deletions), -1)
        self.assertEqual(await redis.ttl(old.deletions), -1)
        self.assertEqual(await redis.hgetall(old.deletions), await redis.hgetall(self.state.deletions))

    async def delete(self, user_id='123', **fields):
        """Вызывает модуль панели из отдельного процесса с независимым соединением."""
        command = dict(projectId=self.project_id, tokenId=self.token_id,
                       telegramBotId=self.telegram_id, userId=user_id, **fields)
        proc = await asyncio.create_subprocess_exec(
            'node', '--import', 'tsx', 'server/routes/botUsers/testing/invalidate-cycle.mjs',
            json.dumps(command), cwd=ROOT, env={**os.environ, 'DEMAND_TEST_REDIS_URL': self.url})
        try:
            self.assertEqual(await asyncio.wait_for(proc.wait(), 15), 0)
        finally:
            if proc.returncode is None:
                proc.kill()
                await proc.wait()
