"""@fileoverview Непрозрачные идентификаторы сеансов вместо хешей Telegram в браузере."""
import hashlib
import hmac
import secrets

_HANDLE_KEY = secrets.token_bytes(32)


def authorization_id(account_id, session_hash):
    """Привязывает идентификатор к карточке и процессу брокера без раскрытия исходного хеша."""
    value = f'{account_id}:{session_hash}'.encode('ascii')
    return hmac.new(_HANDLE_KEY, value, hashlib.sha256).hexdigest()
