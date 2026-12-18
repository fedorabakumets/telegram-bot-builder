"""@fileoverview Проверка экспорта tdata на синтетических ключах без сети."""
import base64
import io
from pathlib import Path
import tempfile
import unittest
import zipfile

from tdata_crypto import TdataError
from tdata_export import export_session
from tdata_session import read_session


class TdataExportTests(unittest.TestCase):
    """Проверяет обратимость экспорта, пароль и расширенный идентификатор."""

    def test_round_trip(self):
        """Читает из распакованной папки tdata тот же DC и ключ с паролем и без, отклоняет неверный пароль."""
        auth = bytes(range(256))
        session = '1' + base64.urlsafe_b64encode(bytes([2, 149, 154, 167, 51, 1, 187]) + auth).decode()
        for password in ('', 'Локальный пароль'):
            for user in ('42', '4294967296'):
                with self.subTest(password=bool(password), user=user), tempfile.TemporaryDirectory() as folder:
                    archive = zipfile.ZipFile(io.BytesIO(export_session(session, user, password)))
                    self.assertEqual(len(archive.namelist()), 5)
                    self.assertTrue(archive.getinfo('tdata/').is_dir())
                    self.assertTrue(archive.getinfo('tdata/D877F783D5D3EF8C/').is_dir())
                    self.assertIn('tdata/key_datas', archive.namelist())
                    archive.extractall(folder)
                    result = read_session(str(Path(folder) / 'tdata'), password)
                    self.assertEqual(result['dcId'], 2)
                    self.assertEqual(base64.b64decode(result['authKey']), auth)
                    with self.assertRaises(TdataError):
                        read_session(str(Path(folder) / 'tdata'), 'неверный пароль')

    def test_invalid_session(self):
        """Не экспортирует пустые или повреждённые ключи."""
        with self.assertRaises(ValueError):
            export_session('1AAAA', '42', '')

    def test_ipv6_and_uint64_identity(self):
        """Сохраняет ключ IPv6-сессии и максимальный широкий идентификатор пользователя."""
        auth = bytes(range(256))
        session = '1' + base64.urlsafe_b64encode(bytes([5]) + bytes(16) + bytes([1, 187]) + auth).decode()
        with tempfile.TemporaryDirectory() as folder:
            archive = zipfile.ZipFile(io.BytesIO(export_session(session, str(2**64 - 1), '')))
            archive.extractall(folder)
            result = read_session(str(Path(folder) / 'tdata'), '')
            self.assertEqual(result['dcId'], 5)
            self.assertEqual(base64.b64decode(result['authKey']), auth)


if __name__ == '__main__':
    unittest.main()
