"""@fileoverview Тестовый SOCKS5-прокси с обязательной авторизацией только для Telegram."""
import asyncio
import hmac
import ipaddress
import os
import socket
import struct

NETWORKS = tuple(ipaddress.ip_network(value) for value in (
    '91.108.56.0/22', '91.108.4.0/22', '91.108.8.0/22', '91.108.16.0/22',
    '91.108.12.0/22', '149.154.160.0/20', '91.105.192.0/23', '91.108.20.0/22', '185.76.151.0/24',
))
active = 0


def allowed(address, port):
    """Разрешает только публичные IPv4 центров данных Telegram на порту 443."""
    ip = ipaddress.ip_address(address)
    return port == 443 and ip.is_global and any(ip in network for network in NETWORKS)


async def pipe(reader, writer):
    """Передаёт поток с ограничением буфера и обратным давлением."""
    while data := await reader.read(65536):
        writer.write(data)
        await writer.drain()


async def handshake(reader, writer):
    """Проверяет SOCKS5, логин и пароль, не разрешая анонимное соединение."""
    version, count = await reader.readexactly(2)
    methods = await reader.readexactly(count)
    if version != 5 or 2 not in methods:
        writer.write(b'\x05\xff'); await writer.drain()
        return False
    writer.write(b'\x05\x02'); await writer.drain()
    version, size = await reader.readexactly(2)
    username = await reader.readexactly(size)
    size = (await reader.readexactly(1))[0]
    password = await reader.readexactly(size)
    accepted = version == 1 and hmac.compare_digest(username, os.environ['PROXY_USERNAME'].encode())
    accepted = accepted and hmac.compare_digest(password, os.environ['PROXY_PASSWORD'].encode())
    writer.write(b'\x01\x00' if accepted else b'\x01\x01'); await writer.drain()
    return accepted


async def destination(reader):
    """Проверяет адрес назначения и закрепляет DNS за разрешённым адресом."""
    version, command, reserved, kind = await reader.readexactly(4)
    if version != 5 or command != 1 or reserved != 0:
        raise ValueError('Недопустимая команда')
    if kind == 1:
        host = socket.inet_ntoa(await reader.readexactly(4))
    elif kind == 3:
        size = (await reader.readexactly(1))[0]
        host = (await reader.readexactly(size)).decode('ascii')
    else:
        raise ValueError('Недопустимый адрес')
    port = struct.unpack('!H', await reader.readexactly(2))[0]
    try:
        addresses = [str(ipaddress.ip_address(host))]
    except ValueError:
        records = await asyncio.get_running_loop().getaddrinfo(host, port, family=socket.AF_INET, type=socket.SOCK_STREAM)
        addresses = sorted({item[4][0] for item in records})
    if not addresses or not all(allowed(address, port) for address in addresses):
        raise ValueError('Направление запрещено')
    return addresses[0], port


async def handle(reader, writer):
    """Обслуживает один проверенный туннель и закрывает оба конца при ошибке."""
    global active
    if active >= 32:
        writer.close(); return
    active += 1
    upstream = None
    tasks = []
    try:
        async with asyncio.timeout(15):
            if not await handshake(reader, writer): return
            host, port = await destination(reader)
            remote, upstream = await asyncio.open_connection(host, port, family=socket.AF_INET)
            writer.write(b'\x05\x00\x00\x01' + b'\x00' * 6); await writer.drain()
        tasks = [asyncio.create_task(pipe(reader, upstream)), asyncio.create_task(pipe(remote, writer))]
        async with asyncio.timeout(3600):
            await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
    except (OSError, ValueError, TimeoutError, asyncio.IncompleteReadError, UnicodeError):
        if not tasks:
            writer.write(b'\x05\x02\x00\x01' + b'\x00' * 6)
    finally:
        for task in tasks: task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        for stream in (upstream, writer):
            if stream:
                stream.close()
                try: await asyncio.wait_for(stream.wait_closed(), 2)
                except (OSError, TimeoutError): pass
        active -= 1


async def main():
    """Запускает сервис только при наличии непустых реквизитов из окружения."""
    if not os.environ.get('PROXY_USERNAME') or len(os.environ.get('PROXY_PASSWORD', '')) < 24:
        raise RuntimeError('Задайте логин и пароль длиной от 24 символов')
    server = await asyncio.start_server(handle, '0.0.0.0', int(os.environ.get('PORT', '1080')), limit=65536)
    print('SOCKS5_READY: авторизация обязательна, разрешён только Telegram TCP/443', flush=True)
    async with server: await server.serve_forever()


if __name__ == '__main__':
    asyncio.run(main())
