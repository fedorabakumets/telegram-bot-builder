"""@fileoverview Чтение снимка IP только у уже активного клиента без повторного подключения."""
import asyncio

from telethon.errors import AuthKeyDuplicatedError, AuthKeyUnregisteredError, FloodWaitError, SessionRevokedError

from telethon_broker_admission import admission
from telethon_broker_connection_info import read_connection_info

AUTH_ERRORS = (AuthKeyDuplicatedError, AuthKeyUnregisteredError, SessionRevokedError)


def empty_info(state):
    """Возвращает ограниченный ответ без адреса, времени и секретов авторизации."""
    return {"state": state, "ip": None, "checkedAt": None, "source": "telegram"}


def active_entry(broker, entry, account_id):
    """Проверяет существующее соединение, не создавая и не подключая клиент."""
    return (not broker.closed and entry is not None and broker.by_account.get(account_id) is entry
            and entry.ready and not entry.closing and not entry.invalid and entry.client.is_connected())


async def read_active_connection(broker, account_id, refresh=False, reader=None,
                                 cache_name="connection_snapshots", empty=empty_info,
                                 cache_result=True, propagate_errors=False):
    """Читает метаданные активного клиента с отдельным кэшем и общим жизненным циклом."""
    snapshots = getattr(broker, cache_name)
    reader = reader or read_connection_info
    entry = broker.by_account.get(account_id)
    if not active_entry(broker, entry, account_id):
        snapshots.pop(account_id, None)
        return empty("inactive")
    async with entry.connection_info_lock:
        try:
            async with admission(entry, lambda: broker.closed):
                if not active_entry(broker, entry, account_id):
                    return empty("inactive")
                now = asyncio.get_running_loop().time()
                cached = snapshots.get(account_id)
                if cache_result and not refresh and cached and cached[0] is entry and cached[1] > now:
                    return dict(cached[2])
                entry.users += 1
                entry.idle.clear()
            try:
                result = await asyncio.wait_for(reader(entry.client), timeout=10)
            except FloodWaitError as error:
                entry.cooldown_until = max(entry.cooldown_until, asyncio.get_running_loop().time() + error.seconds)
                raise
            except AUTH_ERRORS:
                entry.invalid = entry.closing = True
                snapshots.pop(account_id, None)
                raise
            except Exception:
                if propagate_errors:
                    raise
                result = empty("unavailable")
            finally:
                entry.users -= 1
                if not entry.users:
                    entry.idle.set()
            if not active_entry(broker, entry, account_id):
                return empty("inactive")
            if cache_result:
                snapshots[account_id] = (entry, asyncio.get_running_loop().time() + 30, dict(result))
            else:
                snapshots.pop(account_id, None)
            return dict(result)
        finally:
            if entry.invalid and entry.ready and not entry.users:
                async with entry.lock:
                    if entry.invalid and entry.ready and not entry.users:
                        await broker._disconnect(entry, forget=False)
