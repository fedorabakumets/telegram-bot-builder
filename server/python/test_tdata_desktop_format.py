"""@fileoverview Независимая проверка экспорта по формату официального Telegram Desktop.

Структуры: storage/storage_domain.cpp, storage/storage_account.cpp,
main/main_account.cpp и storage/details/storage_file_utilities.cpp в репозитории
https://github.com/telegramdesktop/tdesktop/tree/dev/Telegram/SourceFiles.
Проверка намеренно не использует производственные функции чтения и шифрования.
"""
import base64
import hashlib
import io
import unittest
import zipfile

from unittest.mock import patch
from tdata_export import export_session


# Каждый файл проверен независимым читателем Desktop из коммита 5e63a0031.
# Соль, локальный ключ и заполнение заданы последовательностями от 0 до длины минус 1.
# Хешируем содержимое отдельных файлов, чтобы метаданные ZIP не влияли на результат.
KEY_FILES = {
    '': '8f1835179a93ea591d96b29305bb34444b0346d70c87c03edbac986c4a7ee38e',
    'Пароль Desktop': '94e0efcf34bc01e75bc7b384ea3845e65543f7ffef96e30ee06f4a8e791fa41b',
}
ACCOUNT_FILES = {
    42: '19697d4e6af7a7e3c622d0426a8f8baadaddea9cff164eeee8172a8875f4de74',
    4294967296: '4a614c9ca0ff1ab282cf96b05854c1ffd2655b47df0ac77a793c960303527922',
}
MAP_FILE = '4a56025ea5f4c647d90f3c71d4d274dd48e7f95d911d090b8786a3fe25eb9eec'


class DesktopFormatTests(unittest.TestCase):
    """Сверяет сериализацию с независимым описанием, а не с импортом приложения."""

    def test_exact_desktop_serialization(self):
        """Проверяет пароль, индексы, безопасное имя, широкий ID и сырой ключ."""
        auth = bytes(range(256))
        session = '1' + base64.urlsafe_b64encode(bytes([2, 149, 154, 167, 51, 1, 187]) + auth).decode()
        for password, keys in KEY_FILES.items():
            for user, account in ACCOUNT_FILES.items():
                with self.subTest(password=bool(password), user=user):
                    with patch('tdata_export.os.urandom', side_effect=lambda size: bytes(range(size))):
                        blob = export_session(session, str(user), password)
                    expected = {
                        'tdata/key_datas': keys,
                        'tdata/D877F783D5D3EF8Cs': account,
                        'tdata/D877F783D5D3EF8C/maps': MAP_FILE,
                    }
                    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
                        self.assertCountEqual(archive.namelist(), ['tdata/', 'tdata/D877F783D5D3EF8C/', *expected])
                        for name, digest in expected.items():
                            self.assertEqual(hashlib.sha256(archive.read(name)).hexdigest(), digest, name)


if __name__ == '__main__':
    unittest.main()
