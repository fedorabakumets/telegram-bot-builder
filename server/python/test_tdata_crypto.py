"""@fileoverview Независимые синтетические векторы локального шифра Telegram Desktop."""
import hashlib
import unittest
from unittest.mock import patch

from telethon.crypto import AES
from tdata_crypto import decrypt_local, encrypt_local, local_key, payload_of, read_tdf, write_tdf


def desktop_vector(payload: bytes, key: bytes, declared_size: int | None = None) -> bytes:
    """Создаёт фиксированный вектор по формулам Desktop без вызова проверяемого шифратора."""
    size = len(payload) + 4 if declared_size is None else declared_size
    plain = size.to_bytes(4, 'little') + payload
    plain += b'\x7f' * (-len(plain) % 16)
    message = hashlib.sha1(plain).digest()[:16]
    a = hashlib.sha1(message + key[8:40]).digest()
    b = hashlib.sha1(key[40:56] + message + key[56:72]).digest()
    c = hashlib.sha1(key[72:104] + message).digest()
    d = hashlib.sha1(message + key[104:136]).digest()
    aes_key = a[:8] + b[8:20] + c[4:16]
    aes_iv = a[8:20] + b[:8] + c[16:20] + d[:8]
    return message + AES.encrypt_ige(plain, aes_key, aes_iv)


class DesktopCryptoTests(unittest.TestCase):
    """Сверяет локальный шифр с независимой формулой, а не только с обратной функцией."""

    def test_independent_vectors(self):
        """Совпадает с Desktop для пустого блока, всех границ заполнения и длинного блока."""
        key = bytes(range(256))
        for size in list(range(33)) + [256, 511]:
            payload = bytes(index % 256 for index in range(size))
            expected = desktop_vector(payload, key)
            with self.subTest(size=size), patch('tdata_crypto.os.urandom', side_effect=lambda count: b'\x7f' * count):
                self.assertEqual(encrypt_local(payload, key), expected)
                self.assertEqual(decrypt_local(expected, key), payload)

    def test_rejects_bad_envelopes(self):
        """Не принимает повреждения, неверный ключ и аутентичные блоки с недопустимой длиной."""
        key = bytes(range(256))
        encrypted = desktop_vector(b'test', key)
        for malformed in (encrypted[:-1], bytes(32), encrypted[:20] + bytes([encrypted[20] ^ 1]) + encrypted[21:]):
            self.assertIsNone(decrypt_local(malformed, key))
        self.assertIsNone(decrypt_local(encrypted, bytes(256)))
        for size in (0, 3, 17):
            self.assertIsNone(decrypt_local(desktop_vector(b'test', key, size), key))
        self.assertIsNone(payload_of((16).to_bytes(4, 'little') + bytes(28)))

    def test_key_derivation_and_tdf(self):
        """Выводит ключ независимо и сверяет заголовок и подпись контейнера TDF$."""
        salt, password = bytes(range(32)), 'пароль'.encode()
        for secret, iterations in ((b'', 1), (password, 100_000)):
            expected = hashlib.pbkdf2_hmac('sha512', hashlib.sha512(salt + secret + salt).digest(), salt, iterations, 256)
            self.assertEqual(local_key(salt, secret, iterations), expected)
        payload = b'\x00\x00\x00\x04test'
        version = (3_004_000).to_bytes(4, 'little')
        signature = hashlib.md5(payload + len(payload).to_bytes(4, 'little') + version + b'TDF$').digest()
        self.assertEqual(write_tdf(payload), b'TDF$' + version + payload + signature)
        self.assertEqual(read_tdf(b'TDF$' + version + payload + signature), payload)


if __name__ == '__main__':
    unittest.main()
