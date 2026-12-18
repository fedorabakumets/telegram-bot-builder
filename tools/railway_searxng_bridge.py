"""@fileoverview Закрытый локальный доступ к поиску SearXNG через Railway SSH."""

import asyncio
import base64
import hmac
import json
import os
import sys
from urllib.parse import urlencode

from aiohttp import web

# Аргументы SSH постоянны. Запрос передаётся по stdin отдельно от исполняемого текста.
REMOTE = """
import http.client, os, sys
c = http.client.HTTPConnection('127.0.0.1', int(os.environ.get('SEARXNG_PORT', '8080')), timeout=11)
c.request('GET', '/search?' + sys.stdin.readline().strip(),
          headers={'User-Agent':'bot-builder-agent/1.0', 'Accept':'application/json'})
r = c.getresponse()
if r.status != 200:
    sys.exit(1)
sys.stdout.buffer.write(r.read(2097153))
"""
COMMAND = "python3 -c \"import base64;exec(base64.b64decode('" + base64.b64encode(REMOTE.encode()).decode() + "'))\""


def application(cli, project, secret):
    """Ограничивает доступ ключом и фиксирует назначение и параметры запроса."""
    if len(secret) < 32:
        raise ValueError("Нужен отдельный ключ поиска")
    expected = b"Basic " + base64.b64encode(("agent:" + secret).encode())
    slots = asyncio.Semaphore(4)

    async def search(request):
        """Возвращает только ответ JSON от локального порта поискового контейнера."""
        if not hmac.compare_digest(request.headers.get("Authorization", "").encode(), expected):
            raise web.HTTPUnauthorized()
        q = request.query.get("q", "").strip()
        engines = request.query.get("engines", "google,duckduckgo,yandex,wikipedia")
        if not 0 < len(q) <= 4096 or engines not in ("google,duckduckgo,yandex,wikipedia", "bing,mojeek"):
            raise web.HTTPBadRequest()
        if slots.locked():
            raise web.HTTPTooManyRequests()
        params = urlencode(dict(q=q, language="ru" if request.query.get("language") == "ru" else "en",
                                engines=engines, format="json", safesearch=0))
        async with slots:
            proc = await asyncio.create_subprocess_exec(
                cli, "ssh", "-p", project, "-e", "production", "-s", "searxng", COMMAND,
                stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL)
            try:
                raw, _ = await asyncio.wait_for(proc.communicate((params+"\n").encode()), 16)
                if proc.returncode or len(raw) > 2097152:
                    raise web.HTTPBadGateway()
                data = json.loads(raw)
                if not isinstance(data, dict) or not isinstance(data.get("results"), list):
                    raise web.HTTPBadGateway()
                print("Успешный поиск, результатов:", len(data["results"]), flush=True)
                return web.json_response({"results":data["results"]})
            except (ValueError, asyncio.TimeoutError):
                raise web.HTTPBadGateway() from None
            finally:
                if proc.returncode is None:
                    proc.kill()
                    await proc.wait()

    app = web.Application()
    app.router.add_get("/search", search, allow_head=False)
    return app


if __name__ == "__main__":
    web.run_app(application(sys.argv[1], sys.argv[2], os.environ.pop("SEARCH_BRIDGE_KEY")),
                host="127.0.0.1", port=18890, access_log=None)
