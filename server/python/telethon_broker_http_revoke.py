"""@fileoverview Строгий внутренний маршрут подтверждённого завершения сеансов."""
import re

from aiohttp import web

from telethon_broker_admission import BrokerError
from telethon_broker_config import account_id
from telethon_broker_revoke_authorizations import revoke_active_authorizations


def revoke_authorizations_handler(broker, blocked, body):
    """Принимает только подтверждение, область действия и непрозрачный идентификатор."""
    async def handle(request):
        """Не допускает текущую авторизацию, секреты сессии и неоднозначное тело запроса."""
        document = await body(request)
        scope, session_id = document.get('scope'), document.get('sessionId')
        allowed = {'accountId', 'scope', 'confirm'} | ({'sessionId'} if scope == 'one' else set())
        if (set(document) != allowed or document.get('confirm') is not True or scope not in ('one', 'all')
                or scope == 'one' and (not isinstance(session_id, str) or not re.fullmatch('[a-f0-9]{64}', session_id))):
            raise BrokerError('INVALID_REQUEST', 'Подтвердите завершение выбранных сеансов')
        target = account_id(document)
        if target in blocked:
            raise BrokerError('ACCOUNT_BLOCKED', 'Подключение аккаунта заблокировано', 409)
        result = await revoke_active_authorizations(broker, target, scope, session_id)
        return web.json_response({'result': result}, headers={'Cache-Control': 'private, no-store'})
    return handle
