"""@fileoverview Выдача приватной ссылки и уведомление владельца после авторизации."""
_s = dp.workflow_data["agent_sessions"][user_id]
_oauth_id = str(_s.pop("oauth_id", ""))
_server = next((_item for _item in _s.get("servers", []) if str(_item.get("id")) == _oauth_id), None)


async def _oauth_notify(text):
    """Отправляет итог только владельцу подключения."""
    try:
        await bot.send_message(chat_id=user_id, text=text)
    except Exception:
        pass


async def _oauth_save():
    """Вызывает стандартный узел сохранения профиля при настроенном шифровании."""
    if _s.get("loaded") and _oauth_os.getenv("AGENT_STORAGE_KEY"):
        from types import SimpleNamespace
        async def answer(*args, **kwargs):
            pass
        query = SimpleNamespace(from_user=SimpleNamespace(id=user_id), message=_s.get("message"),
                                answer=answer, _is_fake=True)
        await set_user_var.__globals__["handle_callback_storage_save"](query, state=None)


try:
    if not _server or _server.get("builder") or not _server.get("enabled", True):
        raise _OAuthError("Выберите включённый внешний сервер MCP.")
    if _s.get("chat_id") != user_id:
        raise _OAuthError("Откройте настройки OAuth в личном чате с ботом.")
    # Сообщение с реквизитами не требуется после разбора. Не удаляем карточку кнопки.
    if (_server.get("oauth") or {}).get("client_secret") and _s.get("message") and not _s.get("callback"):
        try:
            await _s["message"].delete()
        except Exception:
            pass
    _link = await _oauth_begin(dp.workflow_data, user_id, _s, _server, _oauth_notify, _oauth_save)
    from aiogram.types import InlineKeyboardButton as _OAuthButton, InlineKeyboardMarkup as _OAuthMarkup
    _s["reply_markup"] = _OAuthMarkup(inline_keyboard=[[_OAuthButton(text="Войти через OAuth", url=_link)]])
    _s["answer"] = "Подтвердите доступ к серверу в течение 10 минут."
except _OAuthError as _error:
    _s["answer"] = str(_error)
except Exception:
    _s["answer"] = "Не удалось открыть OAuth. Проверьте адрес сервера и OAUTH_LISTEN."
