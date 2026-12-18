"""@fileoverview Синтетическая папка tdata: пароль, неверный пароль и битая подпись."""
import base64
import hashlib
import tempfile
import unittest
from pathlib import Path

from tdata_crypto import TdataError, encrypt_local, local_key, pack_int32, pack_qbytearray, write_tdf
from tdata_session import read_session

AUTH = bytes([15]) * 256


def write_fixture(directory: str, passcode: str, auth_key: bytes) -> None:
    """Пишет key_datas и один файл аккаунта на DC 2 тем же форматом, что и чтение."""
    root = Path(directory)
    root.mkdir(parents=True, exist_ok=True)
    salt = bytes(range(32))
    password = passcode.encode('utf-8')
    key = local_key(salt, password, 100_000 if password else 1)
    data_name = b'desktop-account'
    info = pack_int32(1) + pack_int32(0) + pack_qbytearray(data_name)
    account = pack_int32(7) + pack_int32(2) + pack_int32(1) + pack_int32(2) + pack_qbytearray(auth_key)
    payload = b''.join((
        pack_qbytearray(salt),
        pack_qbytearray(encrypt_local(b'wrapped', key)),
        pack_qbytearray(encrypt_local(info, key)),
    ))
    (root / 'key_datas').write_bytes(write_tdf(payload))
    (root / hashlib.md5(data_name).hexdigest()[:16]).write_bytes(write_tdf(encrypt_local(account, key)))
    (root / (hashlib.md5(data_name).hexdigest()[:16] + 's')).write_bytes(b'not-a-session')


class TdataSessionTests(unittest.TestCase):
    """Проверяет круг чтения без обращения к сети."""

    def test_without_password(self):
        """Пустой пароль открывает известный ключ DC 2."""
        with tempfile.TemporaryDirectory() as folder:
            write_fixture(folder, '', AUTH)
            result = read_session(folder, '')
        self.assertEqual(result['dcId'], 2)
        self.assertEqual(result['host'], '149.154.167.51')
        self.assertEqual(result['port'], 443)
        self.assertEqual(result['authKey'], base64.b64encode(AUTH).decode('ascii'))

    def test_with_password(self):
        """Тот же ключ читается, если локальный пароль совпал."""
        with tempfile.TemporaryDirectory() as folder:
            write_fixture(folder, 'secret', AUTH)
            result = read_session(folder, 'secret')
        self.assertEqual(result['authKey'], base64.b64encode(AUTH).decode('ascii'))

    def test_wrong_password(self):
        """Чужой пароль даёт passcode_invalid."""
        with tempfile.TemporaryDirectory() as folder:
            write_fixture(folder, 'secret', AUTH)
            with self.assertRaises(TdataError) as caught:
                read_session(folder, 'other')
        self.assertEqual(caught.exception.code, 'passcode_invalid')

    def test_bad_md5(self):
        """Подмена последних 16 байт key_datas даёт bad_tdata."""
        with tempfile.TemporaryDirectory() as folder:
            write_fixture(folder, '', AUTH)
            path = Path(folder) / 'key_datas'
            data = bytearray(path.read_bytes())
            data[-1] ^= 0xFF
            path.write_bytes(data)
            with self.assertRaises(TdataError) as caught:
                read_session(folder, '')
        self.assertEqual(caught.exception.code, 'bad_tdata')


if __name__ == '__main__':
    unittest.main()
