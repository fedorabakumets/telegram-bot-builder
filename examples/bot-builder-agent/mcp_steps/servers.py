"""@fileoverview Управление подключениями MCP в личном чате."""


def _servers():
    import json
    import re
    import base64
    import ipaddress
    import secrets
    import time
    import os
    from yarl import URL
    from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton

    if int(_s["chat_id"]) != user_id:
        _s["answer"] = "Настраивайте подключения в личном чате с ботом."
        return "reply"
    servers = _s.setdefault("servers", [])
    cb = _s.get("callback", "")
    text = _s.get("text", "").strip()
    pending = _s.get("pending", "")
    sid = (cb or pending).split(":")[-1]
    server = next((s for s in servers if str(s["id"]) == sid), None)

    def menu(title, rows):
        _s["answer"] = title
        _s["edit"] = bool(cb)
        _s["reply_markup"] = InlineKeyboardMarkup(inline_keyboard=[
            [InlineKeyboardButton(text=label[:64], callback_data=action) for label, action in row] for row in rows])
        return "reply"

    def ask(action, title):
        _s["pending"] = f"server:{action}:{sid}"
        return menu(title, [[("Отмена", "s:list")]])

    def close(old):
        _s.update(mcp_job="close", mcp_server=old)
        _s.pop("mcp_approval", None)
        return "send"

    def parse(name, spec, number):
        url = str(spec.get("url") or "").strip()
        headers = spec.get("headers") or {}
        if not isinstance(headers, dict) or not all(isinstance(v, str) for v in headers.values()):
            raise ValueError()
        token = str(spec.get("token") or "")
        if spec.get("username"):
            credentials = spec["username"] + ":" + spec.get("password", "")
            headers["Authorization"] = "Basic " + base64.b64encode(credentials.encode()).decode()
        if spec.get("apiKey"):
            headers[spec.get("header", "X-API-Key")] = spec["apiKey"]
        auth = next((value for key, value in headers.items() if key.lower() == "authorization"), "")
        if auth.lower().startswith("bearer "):
            token = auth[7:].strip()
            headers = {key: value for key, value in headers.items() if key.lower() != "authorization"}
        builder = name.lower().replace("_", "-") == "botcraft-builder" or token.startswith("mcp_")
        if builder and not url:
            url = os.getenv("BOT_BUILDER_URL", "")
        address = URL(url)
        if any(c in name for c in "\r\n") or len(name) > 64:
            raise ValueError()
        if not name.strip() or not address.host or address.scheme not in ("http", "https") or address.user is not None:
            raise ValueError()
        if os.getenv("MCP_ALLOW_PRIVATE", "false").lower() not in ("true", "1", "yes"):
            host = address.host.lower().rstrip(".")
            if host == "localhost" or host.endswith(".localhost"):
                raise ValueError()
            try:
                ip = ipaddress.ip_address(host)
            except ValueError:
                ip = None
            if ip and not ip.is_global:
                raise ValueError()
        return dict(id=number, name=name.strip()[:64], url=str(address.with_fragment(None)), headers=headers,
                    token=token, enabled=True, builder=builder, transport=spec.get("transport", "auto"))

    deletion = _s.pop("mcp_delete", None)
    _s["pending"] = ""
    if cb == "s:add":
        return ask("add", "Пришлите URL или JSON mcpServers. Поддерживаются headers, token, username/password, apiKey и header.")
    if not cb and (pending.startswith("server:") or "{" in text or text.startswith("http")):
        _s["text"] = ""
        if pending.startswith("server:oauth:") and server:
            parts = [] if text in ("-", "") else text.split(maxsplit=1)
            server.update(token="", headers={})
            _s.pop("mcp_approval", None)
            server["oauth"] = dict(client_id=parts[0] if parts else "", client_secret=parts[1] if len(parts)>1 else "")
            _s["oauth_id"] = sid
            return "oauth"
        if pending.startswith("server:edit:") and server:
            spec = json.loads(text) if text.startswith("{") else {"url": text}
            new = parse(spec.get("name", server["name"]), spec, server["id"])
            if any(s is not server and (s["name"] == new["name"] or (s.get("builder") and new["builder"])) for s in servers):
                raise ValueError()
            if server.get("builder") or new["builder"]:
                _s.update(project_id=0, history=[])
            servers[servers.index(server)] = new
            _s["answer"] = "Подключение заменено. Старые реквизиты удалены."
            return close(server)
        if "{" in text:
            doc = json.loads(text[text.index("{"):text.rindex("}")+1])
            specs = doc.get("mcpServers", {doc.get("name", "mcp"): doc})
        else:
            specs = {URL(text).host: {"url": text}}
        start = max([int(s["id"]) for s in servers if str(s["id"]).isdigit()] + [1]) + 1
        items = [parse(name, spec, start+i) for i, (name, spec) in enumerate(specs.items())]
        if len({s["name"] for s in items}) != len(items) or sum(s["builder"] for s in items) > 1:
            raise ValueError()
        if not items or any(item["name"] == s["name"] or (item["builder"] and s.get("builder"))
                            for item in items for s in servers):
            raise ValueError()
        servers.extend(items)
        if any(item["builder"] for item in items):
            _s.update(project_id=0, history=[])
    if server:
        if cb.startswith("s:probe:"):
            _s.update(mcp_job="probe", mcp_server=server)
            return "send"
        if cb.startswith("s:edit:"):
            return ask("edit", "Пришлите новый URL или JSON с url, headers и name. Прежние реквизиты будут удалены.")
        if cb.startswith("s:oauth:"):
            return ask("oauth", "Введите client_id и необязательный client_secret через пробел или - для авторегистрации.")
        if cb.startswith("s:delete:"):
            nonce = secrets.token_hex(8)
            _s["mcp_delete"] = (nonce, server, time.monotonic() + 300)
            return menu("Удалить подключение " + server["name"] + "?", [
                [("Удалить", f"yes:sdel:{nonce}:{sid}"), ("Отмена", "no:sdel:"+sid)]])
        if cb.startswith("yes:sdel:"):
            if not deletion or deletion[1] is not server or deletion[2] < time.monotonic() or cb != f"yes:sdel:{deletion[0]}:{sid}":
                _s["answer"] = "Подтверждение удаления устарело. Откройте /servers."
                return "reply"
            servers.remove(server)
            _s["answer"] = "Подключение удалено."
            return close(server)
        if cb.startswith("s:toggle:"):
            old = dict(server)
            server["enabled"] = not server.get("enabled", True)
            _s["answer"] = "Подключение включено." if server["enabled"] else "Подключение выключено."
            return close(old)
        if cb.startswith("s:show:"):
            return menu(server["name"] + " · " + URL(server["url"]).host, [
                [("Проверить", "s:probe:"+sid), ("Изменить", "s:edit:"+sid)],
                [("Выключить" if server.get("enabled", True) else "Включить", "s:toggle:"+sid), ("OAuth", "s:oauth:"+sid)],
                [("Удалить", "s:delete:"+sid), ("Назад", "s:list")]])
    rows = [[(("🟢 " if s.get("enabled", True) else "⚪ ") + s["name"], "s:show:"+str(s["id"]))] for s in servers]
    return menu("Серверы MCP", rows + [[("Добавить", "s:add"), ("Назад", "menu:account")]])


if not _s.get("callback") and _s.get("message") and (_s.get("pending", "").startswith("server:")
        or "{" in _s.get("text", "") or _s.get("text", "").startswith("http")):
    try:
        await _s["message"].delete()
    except Exception:
        pass
try:
    serveraction = _servers()
except Exception:
    _s.update(answer="Не удалось добавить сервер. Проверьте адрес, формат и уникальность имени.", pending="", text="")
    serveraction = "reply"
