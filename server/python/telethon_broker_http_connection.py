"""@fileoverview Чтение сведений об активном соединении без создания Telegram-клиента."""
from aiohttp import web

from telethon_broker_clients import BrokerError
from telethon_broker_config import account_id


def connection_info_handler(broker, blocked, body, operation="connection_info"):
    """Создаёт обработчик ограниченного запроса IP уже работающей сессии."""
    async def handle(request):
        """Принимает только идентификатор карточки и явный признак обновления."""
        document = await body(request)
        if set(document) - {"accountId", "refresh"} or type(document.get("refresh", False)) is not bool:
            raise BrokerError("INVALID_REQUEST", "Некорректный запрос сведений о подключении")
        target = account_id(document)
        if target in blocked:
            raise BrokerError("ACCOUNT_BLOCKED", "Подключение аккаунта заблокировано", 409)
        result = await getattr(broker, operation)(target, refresh=document.get("refresh", False))
        return web.json_response({"result": result}, headers={"Cache-Control": "private, no-store"})

    return handle
