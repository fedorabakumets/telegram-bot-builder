"""@fileoverview Независимая проверка экспорта по формату официального Telegram Desktop.

Структуры: storage/storage_domain.cpp, storage/storage_account.cpp,
main/main_account.cpp и storage/details/storage_file_utilities.cpp в репозитории
https://github.com/telegramdesktop/tdesktop/tree/dev/Telegram/SourceFiles.
Проверка намеренно не использует производственные функции чтения и шифрования.
"""
import base64
import hashlib
import io
import struct
import unittest
import zipfile

from telethon.crypto import AES
from tdata_export import export_session


def qbytes(stream: io.BytesIO) -> bytes:
    """Читает QByteArray потока Qt 5.1 с независимой проверкой длины."""
    size = struct.unpack('>I', stream.read(4))[0]
    result = stream.read(size)
    if len(result) != size:
        raise ValueError('Неполный массив Qt')
    return result


def tdf(blob: bytes) -> bytes:
    """Проверяет оболочку и контрольную сумму так же, как ReadFile Desktop."""
    if blob[:4] != b'TDF$' or len(blob) < 24:
        raise ValueError('Неверная оболочка')
    payload = blob[8:-16]
    checksum = hashlib.md5(payload + struct.pack('<I', len(payload)) + blob[4:8] + b'TDF$').digest()
    if checksum != blob[-16:]:
        raise ValueError('Неверная контрольная сумма')
    return payload


def decrypt(blob: bytes, key: bytes) -> bytes:
    """Повторяет aesDecryptLocal и DecryptLocal без вызовов кода приложения."""
    if len(blob) < 32 or (len(blob) - 16) % 16:
        raise ValueError('Неверная длина шифротекста')
    msg = blob[:16]
    a = hashlib.sha1(msg + key[8:40]).digest()
    b = hashlib.sha1(key[40:56] + msg + key[56:72]).digest()
    c = hashlib.sha1(key[72:104] + msg).digest()
    d = hashlib.sha1(msg + key[104:136]).digest()
    aes_key = a[:8] + b[8:20] + c[4:16]
    aes_iv = a[8:20] + b[:8] + c[16:20] + d[:8]
    plain = AES.decrypt_ige(blob[16:], aes_key, aes_iv)
    if hashlib.sha1(plain).digest()[:16] != msg:
        raise ValueError('Неверный пароль или подпись')
    size = struct.unpack('<I', plain[:4])[0]
    if size < 4 or size > len(plain) or size <= len(plain) - 16:
        raise ValueError('Неверная длина полезной нагрузки')
    return plain[4:size]


def read_desktop_archive(blob: bytes, password: str) -> tuple[bytes, bytes]:
    """В папке tdata открывает штатное имя аккаунта, расшифровывает индекс и авторизацию Desktop."""
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        if set(archive.namelist()) != {'tdata/', 'tdata/D877F783D5D3EF8C/',
                                       'tdata/key_datas', 'tdata/D877F783D5D3EF8Cs', 'tdata/D877F783D5D3EF8C/maps'}:
            raise ValueError('Неверные имена безопасных файлов Desktop')
        stream = io.BytesIO(tdf(archive.read('tdata/key_datas')))
        salt, wrapped, info = qbytes(stream), qbytes(stream), qbytes(stream)
        if len(salt) != 32:
            raise ValueError('Неверная соль')
        secret = password.encode('utf-8')
        digest = hashlib.sha512(salt + secret + salt).digest()
        key = hashlib.pbkdf2_hmac('sha512', digest, salt, 100000 if secret else 1, 256)
        master = decrypt(wrapped, key)
        if len(master) != 256:
            raise ValueError('Неверный локальный ключ')
        mapping = io.BytesIO(tdf(archive.read('tdata/D877F783D5D3EF8C/maps')))
        if mapping.read(8) != b'\xff' * 8 or decrypt(qbytes(mapping), master) != b'' or mapping.read():
            raise ValueError('Неверная карта аккаунта Desktop')
        index = decrypt(info, master)
        account = io.BytesIO(tdf(archive.read('tdata/D877F783D5D3EF8Cs')))
        record = io.BytesIO(decrypt(qbytes(account), master))
        if record.read(4) != struct.pack('>I', 0x4b):
            raise ValueError('Нет записи авторизации Desktop')
        authorization = qbytes(record)
        if record.read() or account.read():
            raise ValueError('Лишние байты аккаунта')
        return index, authorization


class DesktopFormatTests(unittest.TestCase):
    """Сверяет сериализацию с независимым описанием, а не с импортом приложения."""

    def test_exact_desktop_serialization(self):
        """Проверяет пароль, индексы, безопасное имя, широкий ID и сырой ключ."""
        auth = bytes(range(256))
        session = '1' + base64.urlsafe_b64encode(bytes([2, 149, 154, 167, 51, 1, 187]) + auth).decode()
        for password in ('', 'Пароль Desktop'):
            for user in (42, 4294967296):
                with self.subTest(password=bool(password), user=user):
                    blob = export_session(session, str(user), password)
                    index, serialized = read_desktop_archive(blob, password)
                    self.assertEqual(index, struct.pack('>iii', 1, 0, 0))
                    expected = struct.pack('>QQiii', 2**64 - 1, user, 2, 1, 2) + auth + struct.pack('>i', 0)
                    self.assertEqual(serialized, expected)
                    with self.assertRaises(ValueError):
                        read_desktop_archive(blob, 'Неверный пароль')

    def test_tdf_checksum_is_required(self):
        """Обнаруживает повреждение файла независимо от производственного импортёра."""
        with self.assertRaises(ValueError):
            tdf(b'TDF$' + bytes(36))


if __name__ == '__main__':
    unittest.main()
