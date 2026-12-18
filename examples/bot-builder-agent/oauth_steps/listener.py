"""@fileoverview Одноразовые ожидания OAuth на встроенном HTTP-слушателе бота."""


async def _oauth_listener(data):
    """Запускает один обработчик на диспетчер без журнала URL с кодами авторизации."""
    from aiohttp import web
    pending = data.setdefault("oauth_pending", {})
    async with data.setdefault("oauth_listener_lock", _oauth_async.Lock()):
        if "oauth_listener" in data:
            return pending

        async def callback(request):
            """Принимает только ожидаемое состояние и проверяет издателя до обмена."""
            params = request.query
            state = params.get("state", "")
            headers = {"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"}
            if any(len(params.getall(k, [])) > 1 for k in ("state", "code", "iss", "error")):
                return web.Response(status=400, text="Параметры запроса повторяются.", headers=headers)
            wait = pending.pop(state, None)
            if not wait or wait["expires"] <= _oauth_time.monotonic():
                return web.Response(status=400, text="Неизвестный или просроченный state.", headers=headers)
            wait["timer"].cancel()
            ok = False
            try:
                ok = await wait["finish"](params)
            except Exception:
                pass
            text = "Вход выполнен. Вернитесь в Telegram." if ok else "Вход не выполнен. Запросите новую ссылку."
            return web.Response(status=200 if ok else 400, text=text, headers=headers)

        listen = _oauth_os.getenv("OAUTH_LISTEN") or "127.0.0.1:8787"
        host, port = listen.rsplit(":", 1)
        app = web.Application()
        app.router.add_get("/oauth/callback", callback, allow_head=False)
        runner = web.AppRunner(app, access_log=None)
        await runner.setup()
        try:
            await web.TCPSite(runner, host.strip("[]"), int(port)).start()
        except BaseException:
            await runner.cleanup()
            raise
        data["oauth_listener"] = runner
        return pending


async def _oauth_begin(data, owner, session, server, notify, save):
    """Связывает ответ с владельцем, исходным сервером и версией реквизитов."""
    public = _oauth_os.getenv("OAUTH_PUBLIC_URL", "").strip()
    if not public:
        raise _OAuthError("Задайте OAUTH_PUBLIC_URL для обратного вызова /oauth/callback.")
    if _oauth_url(public).query_string:
        raise _OAuthError("Укажите OAUTH_PUBLIC_URL без параметров запроса.")
    redirect = str(_oauth_url(public.rstrip("/") + "/oauth/callback"))
    identity = (owner, str(server["id"]))
    before = server.get("oauth")
    # Новая попытка отзывает предыдущую даже при незавершённом обмене кода.
    attempts = data.setdefault("oauth_attempts", {})
    attempt = object()
    attempts[identity] = attempt

    def forget():
        """Ограничивает время жизни записи, не затрагивая следующую попытку входа."""
        if attempts.get(identity) is attempt:
            attempts.pop(identity, None)

    _oauth_async.get_running_loop().call_later(660, forget)
    nonce, link, verifier, config, check_issuer = await _oauth_async.wait_for(_oauth_prepare(server, redirect), 30)
    pending = await _oauth_listener(data)

    def current():
        """Отзыв, замена адреса или удаление отменяет даже начатый обмен."""
        return (attempts.get(identity) is attempt and data.get("agent_sessions", {}).get(owner) is session
                and str(server.get("id")) == identity[1] and not server.get("builder")
                and any(s is server for s in session.get("servers", []))
                and server.get("url") == config["resource"] and server.get("oauth") is before
                and server.get("enabled", True))

    async def finish(params):
        """Сохраняет секреты в памяти владельца и через штатный защищённый путь."""
        try:
            if not current() or "error" in params or not params.get("code"):
                raise _OAuthError()
            if (check_issuer or "iss" in params) and params.get("iss") != config["issuer"]:
                raise _OAuthError()
            credentials, token = await _oauth_tokens(config, dict(grant_type="authorization_code",
                code=params["code"], code_verifier=verifier, redirect_uri=redirect))
            if not current():
                raise _OAuthError()
            server.update(oauth=credentials, token=token)
            for key in ("mcp_catalog", "mcp_sessions", "mcp_approval", "mcp_bindings"):
                session.pop(key, None)
        except Exception:
            await notify("OAuth не завершён. Запросите новую ссылку в карточке сервера.")
            return False
        try:
            await save()
        except Exception:
            await notify("OAuth подключён в памяти. Не удалось сохранить настройки.")
            return True
        await notify("OAuth подключён.")
        return True

    if not current():
        raise _OAuthError("Проверьте, что сервер включён и настройки не изменились.")
    for key, wait in list(pending.items()):
        if wait["identity"] == identity:
            pending.pop(key)["timer"].cancel()
    pending[nonce] = dict(identity=identity, finish=finish, expires=_oauth_time.monotonic() + 600,
                          timer=_oauth_async.get_running_loop().call_later(600, pending.pop, nonce, None))
    return link
