"""@fileoverview Два набора поисковых систем SearXNG и резервный поиск по адресу страницы."""


async def _search(query, limit):
    """Получает результаты через настроенный администратором экземпляр SearXNG."""
    import asyncio
    import aiohttp
    import os
    import json
    import re
    from urllib.parse import urlsplit

    endpoint = (os.environ.get("SEARXNG_URL") or "http://localhost:8890").rstrip("/") + "/search"
    # Ключ передаётся только в заголовке HTTPS, без редиректов и параметров адреса.
    key = os.getenv("SEARXNG_API_KEY", "").strip()
    target = urlsplit(endpoint)
    if key and (target.scheme != "https" or not target.hostname or target.username is not None
                or target.query or target.fragment):
        raise ValueError("Для ключа поиска нужен адрес HTTPS без параметров")
    lang = "ru" if re.search("[Ѐ-ӿ]", query) else "en"
    headers = {"User-Agent": "bot-builder-agent/1.0", "Accept": "application/json"}
    if key:
        headers["Authorization"] = "Bearer " + key
    success = False
    async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=18), headers=headers) as client:
        for engines in ("google,duckduckgo,yandex,wikipedia", "bing,mojeek"):
            params = dict(q=query, format="json", language=lang, safesearch="0", engines=engines)
            try:
                # Прямой SearXNG принимает GET, шлюз скрывает поисковый запрос из журнала URL.
                request = (client.post(endpoint, json=params, allow_redirects=False) if key else
                           client.get(endpoint, params=params, allow_redirects=False))
                async with request as resp:
                    resp.raise_for_status()
                    if resp.status != 200:
                        continue
                    data = bytearray()
                    async for chunk in resp.content.iter_chunked(65536):
                        data.extend(chunk)
                        if len(data) > 2 << 20:
                            raise ValueError()
                    payload = await asyncio.to_thread(json.loads, data)
                results = []
                for item in payload["results"]:
                    if not isinstance(item, dict):
                        continue
                    title, link = (str(item.get(key) or "").strip() for key in ("title", "url"))
                    try:
                        url = urlsplit(link)
                    except ValueError:
                        continue
                    host, path = (url.hostname or "").lower().removeprefix("www."), url.path.lower()
                    if not title or not host or url.scheme not in ("http", "https") or url.username is not None:
                        continue
                    if (host == "bing.com" or host.endswith(".bing.com")
                            or host == "yandex.ru" and path.startswith("/currency_converter")
                            or host == "duckduckgo.com" and path in ("", "/")
                            or host.startswith("google.") and path.startswith("/search")):
                        continue
                    snippet = str(item.get("content") or "").strip()
                    results.append(f"{len(results)+1}. {title[:512]}\n{link[:2048]}\n{snippet[:1400]}")
                    if len(results) >= limit:
                        break
                if engines.startswith("google,"):
                    success = True
                if results:
                    return "\n\n".join(results)
            except (aiohttp.ClientError, TimeoutError, ValueError, TypeError, KeyError, AttributeError):
                continue
    if not success:
        raise RuntimeError("Поиск недоступен")
    return ""
