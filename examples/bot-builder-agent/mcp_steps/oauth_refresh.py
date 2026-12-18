"""@fileoverview Безопасный обмен и обновление токенов OAuth в процессе бота."""
import asyncio as _oauth_async
import time as _oauth_time
import os as _oauth_os
from yarl import URL as _OAuthURL


class _OAuthError(Exception):
    """Сообщение, которое не содержит тело ответа сервера."""


def _oauth_url(raw):
    """Запрещает учётные данные в URL и незашифрованный обмен вне локальной разработки."""
    url = _OAuthURL(raw)
    if not url.host or url.user is not None or url.fragment:
        raise _OAuthError("Некорректный адрес OAuth.")
    if url.scheme != "https" and not (url.scheme == "http" and url.host in ("127.0.0.1", "::1", "localhost")):
        raise _OAuthError("Для OAuth нужен адрес HTTPS.")
    return url


async def _oauth_json(raw, **params):
    """Проверяет фактические IP при подключении и не следует перенаправлениям с секретами."""
    import ipaddress
    import aiohttp
    import json
    url = _oauth_url(raw)
    private = _oauth_os.getenv("MCP_ALLOW_PRIVATE", "false").lower() in ("true", "1", "yes")

    def check(host):
        if not private and not ipaddress.ip_address(host).is_global:
            raise _OAuthError("Запрещён локальный адрес OAuth.")

    class Resolver(aiohttp.ThreadedResolver):
        async def resolve(self, *args, **kwargs):
            records = await super().resolve(*args, **kwargs)
            for record in records:
                check(record["host"])
            return records

    if aiohttp.helpers.is_ip_address(url.host):
        check(url.host)
    async with aiohttp.ClientSession(connector=aiohttp.TCPConnector(resolver=Resolver()),
                                     timeout=aiohttp.ClientTimeout(total=20), cookie_jar=aiohttp.DummyCookieJar()) as client:
        method = "POST" if "data" in params or "json" in params else "GET"
        async with client.request(method, url, allow_redirects=False, **params) as response:
            if method == "GET" and response.status == 404:
                return None
            if response.status not in (200, 201):
                raise _OAuthError("Сервер отклонил запрос OAuth.")
            body = bytearray()
            async for chunk in response.content.iter_chunked(16384):
                body.extend(chunk)
                if len(body) > 524288:
                    raise _OAuthError("Слишком большой ответ OAuth.")
            result = json.loads(body)
            if not isinstance(result, dict) or result.get("error"):
                raise _OAuthError("Некорректный ответ OAuth.")
            return result


async def _oauth_tokens(credentials, form):
    """Отправляет код или refresh token только на закреплённый адрес выдачи токена."""
    import aiohttp
    args = dict(form, resource=credentials["resource"])
    auth = None
    if credentials.get("method") == "client_secret_basic":
        auth = aiohttp.BasicAuth(credentials["client_id"], credentials["client_secret"])
    else:
        args["client_id"] = credentials["client_id"]
        if credentials.get("client_secret") and credentials.get("method") != "none":
            args["client_secret"] = credentials["client_secret"]
    body = await _oauth_json(credentials["token_endpoint"], data=args, auth=auth)
    token = body.get("access_token")
    if not isinstance(token, str) or not token.strip() or body.get("token_type", "Bearer").lower() != "bearer":
        raise _OAuthError("Сервер не выдал Bearer-токен.")
    expiry = int(body.get("expires_in") or 0)
    return dict(credentials, expires_at=_oauth_time.time() + expiry if expiry else 0,
                refresh_token=body.get("refresh_token") or credentials.get("refresh_token", "")), token


async def _oauth_refresh(server, force=False):
    """Обновляет истекающий токен один раз при конкурентных обращениях к серверу."""
    locks = dp.workflow_data.setdefault("oauth_refresh_locks", {})
    original = server.get("token")
    async with locks.setdefault(id(server), _oauth_async.Lock()):
        config = server.get("oauth") or {}
        if config.get("resource") != server.get("url"):
            raise _McpError("Пройдите OAuth из карточки сервера.")
        valid = not config.get("expires_at") or config["expires_at"] > _oauth_time.time() + 10
        if server.get("token") and valid and (not force or original != server.get("token")):
            return
        if not config.get("refresh_token"):
            raise _McpError("Повторите вход OAuth из карточки сервера.")
        try:
            updated, token = await _oauth_tokens(config, dict(grant_type="refresh_token", refresh_token=config["refresh_token"]))
        except Exception:
            raise _McpError("Не удалось обновить OAuth. Повторите вход из карточки сервера.") from None
        if config is not server.get("oauth") or server.get("url") != config["resource"]:
            raise _McpError("Настройки OAuth изменились.")
        server.update(oauth=updated, token=token)
