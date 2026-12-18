"""@fileoverview Экспорт сохранённого ключа Telethon в минимальную структуру tdata Desktop."""
import base64
import hashlib
import io
import json
import os
import sys
import zipfile

from tdata_crypto import encrypt_local, local_key, pack_int32, pack_qbytearray, write_tdf


def account_file_name(data_name: bytes = b'data') -> str:
    """Повторяет ToFilePart от первого FileKey MD5 и суффикс безопасной записи Desktop."""
    digest = hashlib.md5(data_name).digest()[:8]
    return ''.join(f'{byte & 15:X}{byte >> 4:X}' for byte in digest) + 's'


def authorization_payload(dc_id: int, auth_key: bytes, user_id: int) -> bytes:
    """Сериализует широкую метку, пользователя, основной DC и сырые ключи авторизации."""
    wide_id = b'\xff' * 8 + user_id.to_bytes(8, 'big')
    keys = pack_int32(1) + pack_int32(dc_id) + auth_key
    serialized = wide_id + pack_int32(dc_id) + keys + pack_int32(0)
    return pack_int32(0x4B) + pack_qbytearray(serialized)


def export_session(session: str, user_id: str, passcode: str) -> bytes:
    """Собирает ключи, авторизацию и обязательную карту без записи секретов на диск."""
    if not isinstance(passcode, str) or len(passcode) > 256 or not isinstance(session, str) or not session.startswith('1'):
        raise ValueError('Некорректные данные экспорта')
    data = base64.b64decode(session[1:], altchars=b'-_', validate=True)
    if len(data) not in (263, 275) or not 1 <= data[0] <= 5 or not any(data[-256:]):
        raise ValueError('Некорректная сессия')
    if not isinstance(user_id, str) or not user_id.isascii() or not user_id.isdecimal():
        raise ValueError('Некорректный пользователь')
    user = int(user_id)
    if not 0 < user < 2**64:
        raise ValueError('Некорректный пользователь')
    salt, master = os.urandom(32), os.urandom(256)
    password = passcode.encode('utf-8')
    key = local_key(salt, password, 100_000 if password else 1)
    info = pack_int32(1) + pack_int32(0) + pack_int32(0)
    keys = b''.join(pack_qbytearray(item) for item in (
        salt, encrypt_local(master, key), encrypt_local(info, master)))
    account = authorization_payload(data[0], data[-256:], user)
    name = account_file_name()
    empty_map = b'\xff' * 8 + pack_qbytearray(encrypt_local(b'', master))
    files = [('key_datas', keys), (name, pack_qbytearray(encrypt_local(account, master))),
             (name[:-1] + '/maps', empty_map)]
    output = io.BytesIO()
    with zipfile.ZipFile(output, 'w', compression=zipfile.ZIP_STORED) as archive:
        # Явные записи каталогов сохраняют структуру папки при распаковке.
        for directory in ('tdata/', f'tdata/{name[:-1]}/'):
            entry = zipfile.ZipInfo(directory)
            entry.external_attr = (0o40700 << 16) | 0x10
            archive.writestr(entry, b'')
        for name, payload in files:
            entry = zipfile.ZipInfo('tdata/' + name)
            entry.external_attr = 0o600 << 16
            archive.writestr(entry, write_tdf(payload))
    return output.getvalue()


def main() -> None:
    """Принимает секреты исключительно через stdin и выдаёт только бинарный архив."""
    try:
        request = json.loads(sys.stdin.readline())
        output = export_session(request['sessionString'], request['userId'], request['passcode'])
    except Exception:
        sys.exit(1)
    sys.stdout.buffer.write(output)


if __name__ == '__main__':
    main()
