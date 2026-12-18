"""@fileoverview Чтение официальных имён аккаунтов и блоков авторизации Telegram Desktop."""
import hashlib

from tdata_crypto import Stream, TdataError


def desktop_name(index: int) -> str:
    """Воспроизводит ComputeDataNameKey и ToFilePart для номера аккаунта Desktop."""
    data_name = 'data' if index == 0 else f'data#{index + 1}'
    digest = hashlib.md5(data_name.encode('utf-8')).digest()[:8]
    return ''.join(f'{byte & 15:X}{byte >> 4:X}' for byte in digest)


def account_names(info: bytes) -> list[str]:
    """Читает индексы Desktop либо имена прежнего синтетического формата конструктора."""
    stream = Stream(info)
    count = stream.int32()
    if not 1 <= count <= 16:
        raise TdataError('bad_tdata')
    if len(info) in (4 + 4 * count, 8 + 4 * count):
        indices = [stream.int32() for _ in range(count)]
        if any(not 0 <= index < 16 for index in indices):
            raise TdataError('bad_tdata')
        return [desktop_name(index) for index in indices]
    names = []
    for _ in range(count):
        stream.int32()
        names.append(hashlib.md5(stream.qbytearray()).hexdigest()[:16])
    return names


def read_desktop_auth(payload: bytes) -> tuple[int, bytes] | None:
    """Снимает блок dbiMtpAuthorization и читает основной ключ без Qt-префикса длины."""
    outer = Stream(payload)
    if outer.int32() != 0x4B:
        return None
    stream = Stream(outer.qbytearray())
    user = stream.int32()
    if user == -1:
        if stream.int32() != -1:
            raise TdataError('bad_tdata')
        stream.take(8)
    main_dc = stream.int32()
    count = stream.int32()
    if not 1 <= main_dc <= 5 or not 1 <= count <= 100:
        raise TdataError('bad_tdata')
    found = None
    for _ in range(count):
        dc, key = stream.int32(), stream.take(256)
        if dc == main_dc and any(key):
            found = key
    return (main_dc, found) if found is not None else None
