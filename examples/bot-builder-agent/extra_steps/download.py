"""@fileoverview Безопасное получение открытой страницы через прямое соединение или прокси."""


class _BlockedPage(ValueError):
    """Отказ соединения без резервного запроса к поисковой системе."""


async def _download_page(url, proxy_url=""):
    """Проверяет адрес каждого перехода и соединяется только с проверенным IP."""
    import asyncio
    import ipaddress
    import aiohttp
    from yarl import URL

    class _PublicConnector(aiohttp.TCPConnector):
        """Отсекает внутренние адреса до открытия сокета, в том числе при перенаправлении."""

        async def _wrap_create_connection(self, *args, addr_infos, req, timeout,
                                          client_error=aiohttp.ClientConnectorError, **kwargs):
            for addr in addr_infos:
                ip = ipaddress.ip_address(addr[4][0])
                if isinstance(ip, ipaddress.IPv6Address):
                    if ip.sixtofour or ip.teredo or ip in ipaddress.ip_network("64:ff9b::/96"):
                        raise _BlockedPage()
                    ip = ip.ipv4_mapped or ip
                if not ip.is_global or ip.is_multicast or ip.is_reserved:
                    raise _BlockedPage()
            if not proxy_url:
                return await super()._wrap_create_connection(
                    *args, addr_infos=addr_infos, req=req, timeout=timeout, client_error=client_error, **kwargs)
            from python_socks.async_.asyncio import Proxy
            proxy = Proxy.from_url(proxy_url.replace("socks5h://", "socks5://", 1))
            host, port = addr_infos[0][4][:2]
            sock = await proxy.connect(dest_host=host, dest_port=port, timeout=12)
            try:
                return await asyncio.get_running_loop().create_connection(*args, sock=sock, **kwargs)
            except BaseException:
                sock.close()
                raise

    current = URL(url if "://" in url else "https://" + url)
    headers = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64; rv:120.0) Gecko/20100101 Firefox/120.0",
               "Accept-Language": "ru,en;q=0.8", "Accept-Encoding": "identity"}
    async with aiohttp.ClientSession(connector=_PublicConnector(force_close=True), headers=headers,
                                     auto_decompress=False, cookie_jar=aiohttp.DummyCookieJar()) as client:
        for _ in range(6):
            if current.scheme not in ("http", "https") or not current.host or current.user is not None:
                raise _BlockedPage()
            async with client.get(current, allow_redirects=False) as response:
                if response.status in (301, 302, 303, 307, 308):
                    current = current.join(URL(response.headers["Location"]))
                    continue
                response.raise_for_status()
                raw = bytearray()
                async for chunk in response.content.iter_chunked(65536):
                    raw.extend(chunk)
                    if len(raw) >= 8 << 20:
                        break
                if not response.content_type.startswith("text/") and b"<html" not in raw[:2048].lower():
                    raise ValueError()
                return bytes(raw[:8 << 20]), response.charset
    raise ValueError()
