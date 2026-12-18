"""@fileoverview Поиск метаданных MCP OAuth, регистрация клиента и PKCE."""
import secrets as _oauth_random


async def _oauth_prepare(server, redirect):
    """Формирует одноразовую ссылку и данные, необходимые только при обмене кода."""
    import hashlib
    import base64
    endpoint = _oauth_url(server["url"])
    # Адрес ресурса становится частью ссылки Telegram. Параметры могут содержать ключи.
    if endpoint.query_string:
        raise _OAuthError("Для OAuth используйте адрес MCP без параметров запроса.")
    origin = str(endpoint.origin())
    resource = None
    for suffix in dict.fromkeys((endpoint.path.rstrip("/"), "")):
        resource = await _oauth_json(origin + "/.well-known/oauth-protected-resource" + suffix)
        if resource is not None:
            break
    if resource is None:
        resource = {}
    if resource.get("resource", server["url"]) != server["url"]:
        raise _OAuthError("Ресурс OAuth не совпадает с адресом MCP.")
    issuer = (resource.get("authorization_servers") or [origin])[0]
    auth = _oauth_url(issuer)
    if auth.query_string:
        raise _OAuthError("Неверный издатель OAuth.")
    root, path = str(auth.origin()), auth.path.rstrip("/")
    meta = None
    for address in (root + "/.well-known/oauth-authorization-server" + path,
                    root + "/.well-known/openid-configuration" + path,
                    root + path + "/.well-known/openid-configuration"):
        meta = await _oauth_json(address)
        if meta is not None:
            break
    if not meta or meta.get("issuer") != issuer:
        raise _OAuthError("Не удалось подтвердить издателя OAuth.")
    for info in (resource, meta):
        if info.get("dpop_bound_access_tokens_required"):
            raise _OAuthError("Этот сервер требует DPoP, который пока не поддерживается.")
        if info.get("tls_client_certificate_bound_access_tokens"):
            raise _OAuthError("Этот сервер требует mutual TLS, который пока не поддерживается.")
    if "S256" not in meta.get("code_challenge_methods_supported", ["S256"]):
        raise _OAuthError("Сервер не поддерживает PKCE S256.")
    authorization = _oauth_url(meta["authorization_endpoint"])
    token_url = _oauth_url(meta["token_endpoint"])
    if authorization.query_string:
        raise _OAuthError("Адрес авторизации не должен содержать готовых параметров.")
    old = server.get("oauth") or {}
    if old.get("issuer", issuer) != issuer or old.get("resource", server["url"]) != server["url"]:
        raise _OAuthError("Издатель или ресурс изменился. Настройте подключение заново.")
    if old.get("client_id") and old.get("token_endpoint", str(token_url)) != str(token_url):
        raise _OAuthError("Адрес выдачи токена изменился. Настройте подключение заново.")
    methods = meta.get("token_endpoint_auth_methods_supported", ["client_secret_post", "client_secret_basic", "none"])
    if old.get("client_id"):
        client = old
    else:
        if not meta.get("registration_endpoint"):
            raise _OAuthError("Укажите client_id зарегистрированного приложения в настройках OAuth.")
        method = next((v for v in ("client_secret_post", "client_secret_basic", "none") if v in methods), None)
        if not method:
            raise _OAuthError("Метод авторизации клиента не поддерживается.")
        client = await _oauth_json(meta["registration_endpoint"], json=dict(
            client_name="bot-builder-agent", redirect_uris=[redirect], response_types=["code"],
            grant_types=["authorization_code", "refresh_token"], token_endpoint_auth_method=method))
    if not client.get("client_id"):
        raise _OAuthError("Не получен идентификатор клиента OAuth.")
    scopes = old.get("scopes") or resource.get("scopes_supported") or meta.get("scopes_supported", [])
    if isinstance(scopes, str):
        scopes = scopes.split()
    if "offline_access" in meta.get("scopes_supported", []) and "offline_access" not in scopes:
        scopes = [*scopes, "offline_access"]
    method = client.get("method") or client.get("token_endpoint_auth_method")
    if not method:
        method = ("client_secret_post" if "client_secret_post" in methods else "client_secret_basic") if client.get("client_secret") else "none"
    if method not in ("client_secret_post", "client_secret_basic", "none"):
        raise _OAuthError("Метод авторизации клиента не поддерживается.")
    config = dict(client_id=client["client_id"], client_secret=client.get("client_secret", ""), method=method,
                  token_endpoint=str(token_url), resource=server["url"], scopes=scopes, issuer=issuer)
    verifier = _oauth_random.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
    nonce = _oauth_random.token_urlsafe(32)
    link = authorization.update_query(response_type="code", client_id=config["client_id"], redirect_uri=redirect,
                                      state=nonce, resource=config["resource"], scope=" ".join(scopes),
                                      code_challenge_method="S256", code_challenge=challenge)
    # Метаданные недоверенного сервера не должны переносить известные секреты в публичную ссылку.
    from urllib.parse import unquote_plus
    display = unquote_plus(str(link))
    secrets = (server.get("token"), config["client_secret"], old.get("refresh_token"),
               *(server.get("headers") or {}).values())
    if any(isinstance(v, str) and len(v) >= 6 and v in display for v in secrets):
        raise _OAuthError("Ссылка авторизации содержит секретные данные.")
    return nonce, str(link), verifier, config, bool(meta.get("authorization_response_iss_parameter_supported"))
