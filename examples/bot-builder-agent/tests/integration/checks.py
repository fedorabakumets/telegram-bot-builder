"""@fileoverview Негативные проверки HTTP, лимитов, подтверждений и изоляции переписок."""
import asyncio
from services import calls


async def failures(bot, services):
    """Проверяет классификацию ошибок без неограниченного повтора."""
    for value, expected in [(401, "401"), (429, "429"), (500, "500"),
                            ("invalid", "некорректный"), ("timeout", "время ожидания")]:
        services.queue.append(value)
        reply = await bot.send("Пример ошибки")
        assert expected in reply.text, reply.text
        assert not services.queue
    services.queue += ["", "", ""]
    reply = await bot.send("Пример пустого ответа")
    assert "MODEL_EMPTY_RESPONSE" in reply.text and not services.queue, reply.text
    services.queue += ["", "После повтора"]
    assert "После повтора" in (await bot.send("Повтори")).text
    print("Ответы 401, 429, 500, испорченный JSON, таймаут и ограниченные повторы проверены.")


async def tools(bot, services):
    """Проверяет несколько вызовов за один шаг, ограничение шагов и отказ MCP."""
    services.queue += [calls("db_list_projects", "get_profile"), calls("db_list_projects"),
                       calls("get_profile"), "Предел шагов"]
    before = len(services.rpc)
    reply = await bot.send("Выполни несколько шагов")
    assert "Предел шагов" in reply.text, reply.text
    ops = [r["params"]["name"] for r in services.rpc[before:] if r["method"] == "tools/call"]
    assert ops == ["db_list_projects", "get_profile", "db_list_projects", "get_profile"], ops
    assert "tools" not in services.requests[-1]
    services.failure = 403
    services.queue += [calls("get_profile")]
    before = len(services.rpc)
    reply = await bot.send("Проверь доступ")
    assert "403" in reply.text and "остановлена" in reply.text, reply.text
    assert len([r for r in services.rpc[before:] if r["method"] == "tools/call"]) == 1
    services.failure = None
    print("Вызовы нескольких инструментов, предел шагов и отсутствие повтора при отказе проверены.")


async def isolation(bot, services, storage):
    """Проверяет параллельные обновления и одноразовую отмену подтверждения."""
    await asyncio.gather(bot.send("Секретное слово А", 50), bot.send("Секретное слово Б", 51))
    for uid, own, other in [(50, "А", "Б"), (51, "Б", "А")]:
        history = str(bot.session(uid)["history"])
        assert "Секретное слово " + own in history and "Секретное слово " + other not in history
    await bot.send("/reset", 50)
    assert not bot.session(50)["history"] and bot.session(51)["history"]
    confirm = await bot.send("/logout", 51)
    no = next(b.callback_data for row in confirm.reply_markup.inline_keyboard for b in row
              if b.callback_data.startswith("no:"))
    first = await bot.send(no, 51, confirm)
    second = await bot.send(no, 51, confirm)
    assert "сохранено" in first.text and "устарело" in second.text, (first.text, second.text)
    for table in ("agent_history", "agent_state"):
        assert len(storage.rows[table]) == 3, table
    assert "mcp_FAKE" not in str(storage.rows)
    assert not services.violations
    print("Одновременная работа, изоляция, сброс, повтор кнопки и отсутствие дубликатов проверены.")



async def cancellation(bot, services):
    """Отменяет висящий запрос кнопкой статуса до получения HTTP-ответа."""
    from aiogram import types
    from transport import message, sequence

    services.queue.append("suspend")
    pending = asyncio.create_task(bot.send("Построй отчёт", 50))
    try:
        await asyncio.wait_for(services.waiting.wait(), 4)
        status = bot.api.sent[-1]
        key = status.reply_markup.inline_keyboard[0][0].callback_data
        assert key.startswith("run:stop:") and len(key.encode()) <= 64
        cb = types.CallbackQuery(id=str(next(sequence)), chat_instance="local", from_user=message(50, "").from_user,
                                 message=status, data=key)
        update = types.Update(update_id=next(sequence), callback_query=cb)
        await asyncio.wait_for(bot.bot.dp.feed_update(bot.bot.bot, update), 4)
        result = await asyncio.wait_for(pending, 4)
        assert "Задача остановлена" in result.text, result.text
        assert not bot.session(50).get("busy")
    finally:
        services.release.set()
        await asyncio.gather(pending, return_exceptions=True)
    print("Остановка запроса кнопкой до HTTP-ответа проверена.")


async def compact(bot, services):
    """Проверяет вызов инструмента через вложенные параметры компактного профиля."""
    services.profile = ["list_sections", "describe_actions", "search_actions", "call_action"]
    answer = calls("call_action")
    answer["tool_calls"][0]["function"]["arguments"] = '{"action_id":"db_list_projects","args":{}}'
    services.queue += [answer, "Получен компактный ответ"]
    reply = await bot.send("Какие есть проекты?", 52)
    assert "компактный ответ" in reply.text, reply.text
    last = next(r for r in reversed(services.rpc) if r["method"] == "tools/call")
    assert last["params"]["name"] == "call_action", last
    assert last["params"]["arguments"]["action_id"] == "db_list_projects"
    assert "TestProject123" in str(services.requests[-1]["messages"][-1])
    await bot.send("/model test/compact", 52)
    assert bot.session(52)["model"] == "test/compact"
    request = calls("call_action")
    request["tool_calls"][0]["function"]["arguments"] = '{"action_id":"db_stop_bot","args":{"bot_id":123}}'
    services.queue.append(request)
    before = len(services.rpc)
    choice = await bot.send("Останови тестового бота", 52)
    approve = next(btn.callback_data for row in choice.reply_markup.inline_keyboard for btn in row
                   if btn.callback_data.startswith("yes:mcp:"))
    assert not any(req["method"] == "tools/call" for req in services.rpc[before:])
    services.queue.append("Подтверждение обработано")
    await bot.send(approve, 52, choice)
    await bot.send(approve, 52, choice)
    ops = [req["params"] for req in services.rpc[before:] if req["method"] == "tools/call"]
    assert len(ops) == 1 and ops[0]["arguments"]["args"]["confirm"] is True, ops
    print("Компактный профиль, одноразовое подтверждение и изменение модели проверены.")


async def group(bot, services):
    """Проверяет, что групповая задача не отправляет личные сообщения и инструменты в модель."""
    from aiogram import types
    from transport import message, sequence

    async def send(text):
        msg = message(42, text).model_copy(update={"chat":types.Chat(id=-222, type="group")})
        start = len(bot.api.sent)
        await bot.bot.dp.feed_update(bot.bot.bot, types.Update(update_id=next(sequence), message=msg))
        return bot.api.sent[start:]

    await bot.send("Личное письмо")
    assert not await send("Сообщение без обращения")
    assert (await send("/start"))[-1].chat.id == -222
    services.queue.append("Ответ для группы")
    replies = await send("Агент, напомни контекст")
    assert replies[-1].chat.id == -222 and "Ответ для группы" in replies[-1].text
    assert "Личное письмо" not in str(services.requests[-1]["messages"])
    assert "botcraft_builder__" not in str(services.requests[-1].get("tools", []))
    await bot.send("/status")
    history = str(bot.session()["history"])
    assert "Личное письмо" in history and "Ответ для группы" not in history
    print("Фильтр группы, адресат и раздельный контекст проверены.")


async def privacy(bot, services, storage):
    """Проверяет границы SQL, журнала, контекста модели и ответов на искусственных секретах."""
    import logging
    import secrets

    marker = secrets.token_hex(18)
    logger = logging.getLogger()
    level, handlers = logger.level, logger.handlers[:]
    before = len(bot.api.sent)
    logger.handlers = [bot.log]
    logger.setLevel(logging.DEBUG)
    try:
        answer = await bot.send("/token mcp_" + marker, 56)
        assert "привязан" in answer.text.lower(), answer.text
        await bot.send("123456789:" + marker, 56)
        await asyncio.sleep(.05)
    finally:
        logger.handlers = handlers
        logger.setLevel(level)
    assert storage.messages, "Тест не зарегистрировал ни одной записи переписки"
    assert marker not in str(storage.writes), "Секрет попал в SQL"
    assert marker not in str(services.requests), "Секрет попал в контекст модели"
    assert marker not in str(bot.api.sent[before:]), "Секрет попал в ответ бота"
    assert marker not in bot.log.stream.getvalue(), "Секрет попал в журнал"
    print("Токены не переданы в SQL, журнал, контекст модели или ответ.")
