"""@fileoverview Изоляция файлов, очереди Redis и снимка тестового обработчика."""

import os
import shutil
import tempfile
from pathlib import Path
from urllib.parse import urlparse


def local_redis_url():
    """Запрещает проверку дочернего процесса с нелокальной базой."""
    address = os.environ.get("DEMAND_TEST_REDIS_URL", "redis://127.0.0.1:6379/0")
    if urlparse(address).hostname not in ("localhost", "127.0.0.1", "::1"):
        raise RuntimeError("Тест разрешён только с локальным Redis")
    return address


def isolated_bot(test):
    """Сохраняет байткод между перезапусками одного теста и удаляет вместе с временной папкой."""
    directory = test.enterContext(tempfile.TemporaryDirectory(prefix="tbb-process-fixture-"))
    return shutil.copyfile(Path(__file__).parent / "fixtures/bot.py", Path(directory) / "bot.py")


async def close_test_queue(queue, state_key):
    """Очищает только ключи текущего теста и гарантирует закрытие соединения."""
    if queue.redis is None:
        await queue.open()
    try:
        await queue.redis.delete(*queue.keys, state_key)
    finally:
        await queue.close()
