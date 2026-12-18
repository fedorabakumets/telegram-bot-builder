"""@fileoverview Чтение сессии из плоской папки tdata Telegram Desktop."""
import base64
import json
import sys
from pathlib import Path

from tdata_crypto import Stream, TdataError, decrypt_local, local_key, read_tdf
from tdata_read_auth import account_names, read_desktop_auth

DC_HOSTS = {
    1: '149.154.175.50',
    2: '149.154.167.51',
    3: '149.154.175.100',
    4: '149.154.167.91',
    5: '149.154.171.5',
}


def derive_keys(salt: bytes, password: bytes) -> list[bytes]:
    """Считает ключ пароля и один запасной вариант для старых клиентов без пароля."""
    keys = [local_key(salt, password, 100_000 if password else 1)]
    if not password:
        keys.append(local_key(salt, password, 4000))
    return keys


def unlock(salt: bytes, key_encrypted: bytes, info_encrypted: bytes, password: bytes) -> tuple[bytes, bytes]:
    """Открывает info тем же локальным ключом или ключом из keyEncrypted."""
    for key in derive_keys(salt, password):
        info = decrypt_local(info_encrypted, key)
        if info is not None:
            return key, info
        master = decrypt_local(key_encrypted, key)
        if master is not None and len(master) == 256:
            info = decrypt_local(info_encrypted, master)
            if info is not None:
                return master, info
    raise TdataError('passcode_invalid' if password else 'passcode_required')


def read_pairs(stream: Stream, count: int, main_dc: int) -> tuple[int, bytes] | None:
    """Читает пары DC и ключ QByteArray ровно на 256 байт."""
    found: bytes | None = None
    for _ in range(count):
        dc = stream.int32()
        key = stream.qbytearray()
        if len(key) != 256:
            return None
        if dc == main_dc and any(key):
            found = key
    return (main_dc, found) if found is not None else None


def read_auth(payload: bytes) -> tuple[int, bytes] | None:
    """Читает официальный блок Desktop либо прежний синтетический формат конструктора."""
    if payload[:4] == b'\x00\x00\x00K':
        return read_desktop_auth(payload)
    stream = Stream(payload)
    if stream.int32() == -1:
        stream.take(8)
    main_dc = stream.int32()
    if not 1 <= main_dc <= 5:
        return None
    mark = stream.pos
    count = stream.int32()
    if 1 <= count <= 5:
        return read_pairs(stream, count, main_dc)
    stream.pos = mark
    raw = stream.take(256)
    return (main_dc, raw) if any(raw) else None


def open_account(blob: bytes, key: bytes) -> bytes | None:
    """Снимает TDF и расшифровывает файл аккаунта локальным ключом."""
    payload = read_tdf(blob)
    plain = decrypt_local(payload, key)
    if plain is not None:
        return plain
    return decrypt_local(Stream(payload).qbytearray(), key)


def read_session(directory: str, passcode: str) -> dict[str, object]:
    """Читает первый аккаунт папки, чей файл расшифровывается в ненулевой ключ."""
    root = Path(directory)
    files = {path.name.casefold(): path for path in root.iterdir() if path.is_file()}
    payload = read_tdf((root / 'key_datas').read_bytes())
    stream = Stream(payload)
    salt = stream.qbytearray()
    key_encrypted = stream.qbytearray()
    info_encrypted = stream.qbytearray()
    if len(salt) != 32:
        raise TdataError('bad_tdata')
    key, info = unlock(salt, key_encrypted, info_encrypted, passcode.encode('utf-8'))
    for name in account_names(info):
        for suffix in ('s', '0', '1', ''):
            path = files.get((name + suffix).casefold())
            if path is None:
                continue
            try:
                plain = open_account(path.read_bytes(), key)
                auth = read_auth(plain) if plain is not None else None
            except TdataError:
                continue
            if auth:
                dc, auth_key = auth
                return {'ok': True, 'dcId': dc, 'host': DC_HOSTS[dc], 'port': 443,
                        'authKey': base64.b64encode(auth_key).decode('ascii')}
    raise TdataError('no_session')


def answer(request: object) -> dict[str, object]:
    """Превращает одну команду stdin в одну строку JSON без текста исключения."""
    try:
        if not isinstance(request, dict):
            raise TdataError('bad_tdata')
        directory, passcode = request.get('directory'), request.get('passcode') or ''
        if not isinstance(directory, str) or not isinstance(passcode, str):
            raise TdataError('bad_tdata')
        return read_session(directory, passcode)
    except TdataError as error:
        return {'ok': False, 'error': error.code}
    except Exception:
        return {'ok': False, 'error': 'bad_tdata'}


def main() -> None:
    """Читает JSON из stdin и пишет единственную строку JSON в stdout."""
    try:
        request = json.loads(sys.stdin.readline() or '')
    except json.JSONDecodeError:
        request = None
    sys.stdout.write(json.dumps(answer(request)) + '\n')
    sys.stdout.flush()


if __name__ == '__main__':
    main()
