"""@fileoverview Подтверждённое завершение чужих сеансов с обязательным сохранением текущего."""
import hmac

from telethon.errors import RPCError, FreshResetAuthorisationForbiddenError, HashInvalidError
from telethon.tl.functions.account import GetAuthorizationsRequest, ResetAuthorizationRequest
from telethon.tl.functions.auth import ResetAuthorizationsRequest

from telethon_broker_admission import BrokerError
from telethon_broker_authorization_ids import authorization_id
from telethon_broker_connection_state import read_active_connection


def inactive_action(_state):
    """Не разрешает изменять сеансы без работающего соединения конструктора."""
    raise BrokerError('NOT_AUTHORIZED', 'Подключение аккаунта не активно', 409)


async def revoke_authorizations(client, account_id, scope, session_id):
    """Повторно сверяет актуальный список и выполняет только явно подтверждённое действие."""
    try:
        response = await client(GetAuthorizationsRequest())
        current = [item for item in response.authorizations if item.current]
        if len(current) != 1:
            raise BrokerError('CURRENT_SESSION_UNAVAILABLE', 'Не удалось определить текущий сеанс', 409)
        if scope == 'all':
            success = await client(ResetAuthorizationsRequest())
        else:
            matches = [item for item in response.authorizations
                       if hmac.compare_digest(authorization_id(account_id, item.hash), session_id)]
            if len(matches) != 1:
                raise BrokerError('SESSION_NOT_FOUND', 'Обновите список сеансов', 409)
            if matches[0].current or matches[0].hash == current[0].hash:
                raise BrokerError('CURRENT_SESSION_PROTECTED', 'Текущий сеанс нельзя завершить', 409)
            success = await client(ResetAuthorizationRequest(hash=matches[0].hash))
        if success is not True:
            raise BrokerError('RESET_NOT_CONFIRMED', 'Telegram не подтвердил завершение', 502)
        return {'success': True}
    except RPCError as error:
        if isinstance(error, FreshResetAuthorisationForbiddenError) or getattr(error, 'message', '') == 'FRESH_RESET_AUTHORISATION_FORBIDDEN':
            raise BrokerError('FRESH_RESET_AUTHORISATION_FORBIDDEN',
                              'Telegram запрещает завершать другие сеансы в первые 24 часа после входа', 409) from None
        if isinstance(error, HashInvalidError) or getattr(error, 'message', '') == 'HASH_INVALID':
            raise BrokerError('SESSION_NOT_FOUND', 'Обновите список сеансов', 409) from None
        raise


async def revoke_active_authorizations(broker, account_id, scope, session_id=None):
    """Использует общий жизненный цикл без нового соединения, кэша действий и автоматических повторов."""
    async def perform(client):
        """Сбрасывает прежние списки даже при неопределённом результате сетевого запроса."""
        try:
            return await revoke_authorizations(client, account_id, scope, session_id)
        finally:
            broker.authorization_snapshots.pop(account_id, None)
    return await read_active_connection(broker, account_id, True, perform, 'authorization_snapshots',
                                        inactive_action, cache_result=False, propagate_errors=True)
