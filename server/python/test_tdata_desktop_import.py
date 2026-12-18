"""@fileoverview Проверка импорта официальных вариантов авторизации и индексов Desktop."""
import base64
import struct
import tempfile
import unittest
from pathlib import Path

from tdata_crypto import TdataError, encrypt_local, local_key, pack_qbytearray, write_tdf
from tdata_read_auth import account_names, read_desktop_auth
from tdata_session import read_session


def authorization(wide: bool, count: int = 1) -> bytes:
    """Собирает официальный блок авторизации без функций сериализации экспортёра."""
    identity = struct.pack('>QQ', 2**64 - 1, 4294967296) if wide else struct.pack('>i', 42)
    serialized = identity + struct.pack('>iii', 2, count, 2) + bytes(range(256)) + struct.pack('>i', 0)
    return struct.pack('>I', 0x4b) + pack_qbytearray(serialized)


class DesktopImportTests(unittest.TestCase):
    """Проверяет совместимость широкого ID, прежнего ID и безопасных файлов."""

    def test_user_id_variants(self):
        """Старый int32 и современный uint64 читаются одинаково."""
        for wide in (False, True):
            self.assertEqual(read_desktop_auth(authorization(wide)), (2, bytes(range(256))))

    def test_secondary_account_and_safe_suffixes(self):
        """Читает индекс второго аккаунта и резервные варианты безопасного имени."""
        info = struct.pack('>iii', 1, 1, 1)
        name = account_names(info)[0]
        self.assertEqual(name, 'A7FDF864FBC10B77')
        salt, master = bytes(range(32)), bytes(range(256))
        key = local_key(salt, b'', 1)
        key_data = b''.join(pack_qbytearray(item) for item in (
            salt, encrypt_local(master, key), encrypt_local(info, master)))
        account = pack_qbytearray(encrypt_local(authorization(True), master))
        for suffix in ('s', '0', '1'):
            with self.subTest(suffix=suffix), tempfile.TemporaryDirectory() as folder:
                root = Path(folder)
                (root / 'key_datas').write_bytes(write_tdf(key_data))
                (root / (name + suffix)).write_bytes(write_tdf(account))
                result = read_session(folder, '')
                self.assertEqual(result['dcId'], 2)
                self.assertEqual(base64.b64decode(result['authKey']), bytes(range(256)))

    def test_invalid_counts_and_indices(self):
        """Не принимает отрицательные и чрезмерные счётчики или индексы."""
        for count in (-1, 0, 101):
            with self.subTest(count=count), self.assertRaises(TdataError):
                read_desktop_auth(authorization(True, count))
        for info in (struct.pack('>i', 0), struct.pack('>i', 17), struct.pack('>iii', 1, -1, 0)):
            with self.subTest(info=info), self.assertRaises(TdataError):
                account_names(info)


if __name__ == '__main__':
    unittest.main()
