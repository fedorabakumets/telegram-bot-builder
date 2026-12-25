"""@fileoverview Раздельные каталоги байткода и освобождение ресурсов при сбоях."""

import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from process_test_fixture import close_test_queue, isolated_bot, local_redis_url


class ProcessFixtureTests(unittest.IsolatedAsyncioTestCase):
    """Проверяет изоляцию двух запусков без вызова Telegram."""

    def test_isolated_cache_cleanup(self):
        """Удаление одной копии с кэшем сохраняет другую и исходную фикстуру."""
        first, second = unittest.TestCase(), unittest.TestCase()
        self.addCleanup(first.doCleanups)
        self.addCleanup(second.doCleanups)
        original = Path(__file__).parent / "fixtures/bot.py"
        left, right = isolated_bot(first), isolated_bot(second)
        self.assertNotEqual(left.parent, right.parent)
        self.assertNotEqual(left.parent, original.parent)
        self.assertNotEqual(right.parent, original.parent)
        cache = left.parent / ".botcode"
        cache.mkdir()
        (cache / "bot.bin").write_bytes(b"cache")
        first.doCleanups()
        self.assertFalse(left.parent.exists())
        self.assertEqual(right.read_bytes(), original.read_bytes())

    def test_remote_redis_rejected(self):
        """Не подключается к нелокальному адресу даже при явной переменной."""
        with patch.dict("os.environ", DEMAND_TEST_REDIS_URL="redis://example.org:6379/0"):
            with self.assertRaises(RuntimeError):
                local_redis_url()

    async def test_close_after_delete_error(self):
        """Ошибка удаления не скрывается и не удерживает соединение."""
        delete = AsyncMock(side_effect=RuntimeError("Ошибка Redis"))
        queue = SimpleNamespace(redis=SimpleNamespace(delete=delete), keys=["pending"], close=AsyncMock())
        with self.assertRaisesRegex(RuntimeError, "Ошибка Redis"):
            await close_test_queue(queue, "snapshot")
        delete.assert_awaited_once_with("pending", "snapshot")
        queue.close.assert_awaited_once_with()
