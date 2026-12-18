"""@fileoverview Чтение последнего IP текущей авторизации без создания Telegram-клиента."""

import ipaddress
from datetime import datetime, timezone

from telethon.errors import AuthKeyDuplicatedError, AuthKeyUnregisteredError, FloodWaitError, SessionRevokedError
from telethon.tl.functions.account import GetAuthorizationsRequest


def unavailable_connection_info():
    """Возвращает ограниченный ответ без сведений о других устройствах и причинах ошибки."""
    return {"state": "unavailable", "ip": None, "checkedAt": None, "source": "telegram"}


async def read_connection_info(client):
    """Получает IP единственной текущей авторизации через уже переданный активный клиент."""
    try:
        result = await client(GetAuthorizationsRequest())
        current = [item for item in result.authorizations if getattr(item, "current", False) is True]
        if len(current) != 1 or not isinstance(current[0].ip, str) or "%" in current[0].ip:
            return unavailable_connection_info()
        address = str(ipaddress.ip_address(current[0].ip))
        return {"state": "active", "ip": address,
                "checkedAt": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
                "source": "telegram"}
    except (AuthKeyDuplicatedError, AuthKeyUnregisteredError, SessionRevokedError, FloodWaitError):
        raise
    except Exception:
        return unavailable_connection_info()
