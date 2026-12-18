"""@fileoverview Разбор TDF, потока Qt 5.1 и локального шифра Telegram Desktop."""
import hashlib
import os

from telethon.crypto import AES


class TdataError(Exception):
    """Ошибка формата или пароля с коротким кодом для ответа Node."""

    def __init__(self, code: str) -> None:
        """Сохраняет безопасный код ошибки без содержимого секретного блока."""
        self.code = code


class Stream:
    """Курсор по big-endian потоку QDataStream."""

    def __init__(self, data: bytes) -> None:
        """Создаёт курсор перед первым байтом потока Qt."""
        self.data = data
        self.pos = 0

    def take(self, size: int) -> bytes:
        """Читает ровно size байт или сообщает о битом блоке."""
        end = self.pos + size
        if size < 0 or end > len(self.data):
            raise TdataError('bad_tdata')
        chunk = self.data[self.pos:end]
        self.pos = end
        return chunk

    def int32(self) -> int:
        """Читает знаковое int32 в порядке Qt."""
        return int.from_bytes(self.take(4), 'big', signed=True)

    def qbytearray(self) -> bytes:
        """Читает QByteArray: 0xFFFFFFFF означает пустой массив."""
        length = int.from_bytes(self.take(4), 'big')
        if length == 0xFFFFFFFF:
            return b''
        return self.take(length)


def read_tdf(blob: bytes) -> bytes:
    """Снимает оболочку TDF$ и проверяет MD5 полезной нагрузки."""
    if len(blob) < 24 or blob[:4] != b'TDF$':
        raise TdataError('bad_tdata')
    version = int.from_bytes(blob[4:8], 'little')
    payload, sign = blob[8:-16], blob[-16:]
    expect = hashlib.md5(payload + len(payload).to_bytes(4, 'little')
                          + version.to_bytes(4, 'little') + b'TDF$').digest()
    if sign != expect:
        raise TdataError('bad_tdata')
    return payload


def write_tdf(payload: bytes, version: int = 3_004_000) -> bytes:
    """Собирает файл TDF$ с той же подписью, которую проверяет чтение."""
    sign = hashlib.md5(payload + len(payload).to_bytes(4, 'little')
                        + version.to_bytes(4, 'little') + b'TDF$').digest()
    return b'TDF$' + version.to_bytes(4, 'little') + payload + sign


def local_key(salt: bytes, password: bytes, iterations: int) -> bytes:
    """Выводит 256-байтный локальный ключ из соли и пароля Desktop."""
    digest = hashlib.sha512(salt + password + salt).digest()
    return hashlib.pbkdf2_hmac('sha512', digest, salt, iterations, dklen=256)


def aes_material(msg_key: bytes, key: bytes) -> tuple[bytes, bytes]:
    """Собирает ключ и вектор AES-IGE из локального ключа, сдвиг x = 8."""
    x = 8
    a = hashlib.sha1(msg_key + key[x:x + 32]).digest()
    b = hashlib.sha1(key[x + 32:x + 48] + msg_key + key[x + 48:x + 64]).digest()
    c = hashlib.sha1(key[x + 64:x + 96] + msg_key).digest()
    d = hashlib.sha1(msg_key + key[x + 96:x + 128]).digest()
    aes_key = a[:8] + b[8:20] + c[4:16]
    aes_iv = a[8:20] + b[:8] + c[16:20] + d[:8]
    return aes_key, aes_iv


def payload_of(decrypted: bytes) -> bytes | None:
    """Снимает длину Desktop, включающую четыре байта префикса, и до 15 байт заполнения."""
    if len(decrypted) < 4:
        return None
    length = int.from_bytes(decrypted[:4], 'little')
    if length < 4 or length > len(decrypted) or length <= len(decrypted) - 16:
        return None
    return decrypted[4:length]


def decrypt_local(encrypted: bytes, key: bytes) -> bytes | None:
    """Проверяет SHA1 всего расшифрованного блока, включая длину и заполнение Desktop."""
    if len(key) != 256 or len(encrypted) <= 16 or (len(encrypted) - 16) % 16:
        return None
    msg_key, cipher = encrypted[:16], encrypted[16:]
    decrypted = AES.decrypt_ige(cipher, *aes_material(msg_key, key))
    if hashlib.sha1(decrypted).digest()[:16] == msg_key:
        return payload_of(decrypted)
    return None


def encrypt_local(payload: bytes, key: bytes) -> bytes:
    """Шифрует блок как PrepareEncrypted в Telegram Desktop: длина, заполнение, SHA1 и AES-IGE."""
    if len(key) != 256:
        raise TdataError('bad_tdata')
    body = (len(payload) + 4).to_bytes(4, 'little') + payload
    pad = (-len(body)) % 16
    if pad:
        body += os.urandom(pad)
    msg_key = hashlib.sha1(body).digest()[:16]
    return msg_key + AES.encrypt_ige(body, *aes_material(msg_key, key))


def pack_int32(value: int) -> bytes:
    """Кодирует int32 так же, как QDataStream Qt 5.1."""
    return int(value).to_bytes(4, 'big', signed=True)


def pack_qbytearray(data: bytes) -> bytes:
    """Кодирует QByteArray с длиной в начале."""
    return len(data).to_bytes(4, 'big') + data
