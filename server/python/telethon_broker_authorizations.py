"""@fileoverview Безопасное представление сеансов Telegram без ключей и хешей авторизаций."""
import ipaddress
from datetime import datetime, timezone

from telethon.tl.functions.account import GetAuthorizationsRequest
from telethon_broker_authorization_ids import authorization_id


def empty_authorizations(state):
    """Возвращает состояние без сохранённых сведений о сеансах."""
    return {"state": state, "sessions": [], "total": 0, "checkedAt": None, "source": "telegram"}


def text(value):
    """Ограничивает длину текстовых метаданных, не подставляя отсутствующие сведения."""
    return value.strip()[:256] if isinstance(value, str) else ""


def date(value):
    """Передаёт дату UTC в ISO либо отсутствие даты."""
    if not isinstance(value, datetime):
        return None
    return value.replace(tzinfo=value.tzinfo or timezone.utc).astimezone(timezone.utc).isoformat()


def address(value):
    """Оставляет только корректный IP без локальной области IPv6."""
    try:
        return str(ipaddress.ip_address(value)) if isinstance(value, str) and '%' not in value else None
    except ValueError:
        return None


async def read_authorizations(client, account_id=""):
    """Читает метаданные сеансов через переданный клиент без управления авторизациями."""
    response = await client(GetAuthorizationsRequest())
    entries = sorted(response.authorizations, key=lambda item: not bool(item.current))
    sessions = [{
        "id": None if item.current else authorization_id(account_id, item.hash),
        "current": bool(item.current), "device": text(item.device_model),
        "app": text(item.app_name), "platform": text(item.platform),
        "country": text(item.country), "region": text(item.region), "ip": address(item.ip),
        "createdAt": date(item.date_created), "lastActiveAt": date(item.date_active),
    } for item in entries[:256]]
    return {"state": "active", "sessions": sessions, "total": len(entries),
            "checkedAt": datetime.now(timezone.utc).isoformat(), "source": "telegram"}
