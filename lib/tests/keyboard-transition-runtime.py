"""@fileoverview Исполнение переходов и сборки клавиатур без запросов к Telegram."""
from __future__ import annotations

import ast
import asyncio
import json
import logging
import sys
from textwrap import dedent
import types as aiogram_types
from types import SimpleNamespace
from unittest.mock import AsyncMock

from aiogram.types import InlineKeyboardButton, KeyboardButton
from aiogram.utils.keyboard import InlineKeyboardBuilder, ReplyKeyboardBuilder

payload = json.load(sys.stdin)
user_id = 42
message = SimpleNamespace(from_user=SimpleNamespace(id=user_id), message_id=1, text="Анна")
user_data = {}
update_user_data_in_db = AsyncMock()
handle_callback_node_target = AsyncMock()
save_user_data_to_db = AsyncMock()
get_user_from_db = AsyncMock(return_value=None)
state_marker = object()


def check_user_variable_inline(key, data):
    """Проверяет наличие значения для условного сообщения."""
    return (bool(data.get(key)),)


def replace_variables_in_text(text, *_):
    """Возвращает статическую подпись кнопки."""
    return text


async def check_helpers():
    """Проверяет однократный пропуск, условия и передачу контекста."""
    user_data[user_id] = {"skipDataCollectionTransition": True}
    exec("async def skip():\n" + payload["skip"], globals())
    await skip()
    update_user_data_in_db.assert_not_awaited()
    await skip()
    update_user_data_in_db.assert_awaited_once_with(user_id, "user_name", message.text)
    exec("async def conditional():\n" + payload["conditional"] + "\n    return text", globals())
    assert await conditional() == "Привет!"
    get_user_from_db.return_value = {"user_data": {"user_role": "admin"}}
    assert await conditional() == "Привет, администратор!"
    for args, values, expected in [("", (), None), ("state", (state_marker,), state_marker)]:
        handle_callback_node_target.reset_mock()
        exec(f"async def transition({args}):\n" + payload["fake"], globals())
        await transition(*values)
        handle_callback_node_target.assert_awaited_once()
        call = handle_callback_node_target.await_args
        assert call.kwargs["state"] is expected
        assert call.args[0].data == "node_target" and call.args[0].from_user is message.from_user


async def check_goto():
    """Проверяет переход из режима выбора с ожидаемым подтверждением."""
    handle_callback_node_target.reset_mock()
    exec("async def goto():\n" + payload["goto"], globals())
    user_data[user_id] = {"multi_select_node": "node_multi_2", "multi_select_node_multi_2": ["Опция"]}
    message.text = "Перейти"
    await goto()
    save_user_data_to_db.assert_awaited_once_with(user_id, "choices", "Опция")
    handle_callback_node_target.assert_awaited_once()
    call = handle_callback_node_target.await_args
    assert call.kwargs["state"] is None
    assert call.args[0].data == "node_target" and "multi_select_node" not in user_data[user_id]
    assert await call.args[0].answer() is None


async def check_selection(code, source, variable, target, key, label):
    """Проверяет запись выбора и фактическую разметку aiogram после перехода."""
    tree = ast.parse(code)
    functions = {n.name: n for n in tree.body if isinstance(n, ast.AsyncFunctionDef)}
    done = functions["handle_multi_select_done"]
    option = functions["handle_multi_select_option"]
    option_filter = eval(compile(ast.Expression(option.decorator_list[0].args[0]), "filter", "eval"))
    assert not option_filter(SimpleNamespace(data="multi_select_done_" + source))
    option.decorator_list.clear()
    done.decorator_list.clear()
    namespace = dict(globals())
    callback = AsyncMock()
    namespace["handle_callback_" + target] = callback
    exec(compile(ast.Module([done], []), "done", "exec"), namespace)
    for prefix, selected in [("done_", ["А", "Б"]), ("multi_select_done_", []), ("done_", "Повтор")]:
        update_user_data_in_db.reset_mock()
        callback.reset_mock()
        user_data[user_id] = {"multi_select_" + source: selected, "multi_select_node": source}
        event = SimpleNamespace(data=prefix + source, from_user=message.from_user, answer=AsyncMock())
        await namespace["handle_multi_select_done"](event, state_marker)
        expected_value = selected if isinstance(selected, str) else ", ".join(selected)
        update_user_data_in_db.assert_awaited_once_with(user_id, variable, expected_value)
        callback.assert_awaited_once_with(event, state=state_marker)
        assert user_data[user_id][variable] == expected_value
        assert "multi_select_node" not in user_data[user_id]

    body = functions["handle_callback_" + target].body
    assignments = {n.targets[0].id: i for i, n in enumerate(body)
                   if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name)}
    keyboard_code = ast.Module(body[assignments["builder"]:assignments["keyboard"] + 1], [])
    namespace["all_user_vars"] = {key: {"value": label}}
    for draft, expected in [(None, "✅ " + label), ([], label)]:
        user_data[user_id] = {} if draft is None else {"multi_select_" + target: draft}
        exec(compile(keyboard_code, "keyboard", "exec"), namespace)
        keyboard = namespace["keyboard"]
        rows = keyboard.keyboard if target == "reply_node" else keyboard.inline_keyboard
        assert rows[0][0].text == expected, rows
        assert rows[-1][-1].text == "Готово"


    if target == "multi_select_node":
        namespace["calculate_optimal_columns"] = lambda count: 2
        exec(compile(ast.Module([option], []), "option", "exec"), namespace)
        edit = AsyncMock()
        event = SimpleNamespace(data="ms_multi_select_node_btn_1", from_user=message.from_user,
                                answer=AsyncMock(), message=SimpleNamespace(edit_reply_markup=edit))
        user_data[user_id] = {"multi_select_" + target: label}
        assert option_filter(event)
        await namespace["handle_multi_select_option"](event)
        assert user_data[user_id]["multi_select_" + target] == []
        edit.assert_awaited_once()
        event.data = "ms_elect_node_btn_1"
        await namespace["handle_multi_select_option"](event)
        assert user_data[user_id]["multi_select_" + target] == [label]
    if target == "reply_node":
        reply = functions["handle_multi_select_reply"]
        reply.decorator_list.clear()
        exec(compile(ast.Module([reply], []), "reply", "exec"), namespace)
        for initial in (None, {"value": label}):
            user_data[user_id] = {"multi_select_node": target, "multi_select_type": "reply"}
            if initial:
                user_data[user_id]["multi_select_" + target] = initial
            event = SimpleNamespace(from_user=message.from_user, text=label, answer=AsyncMock())
            await namespace["handle_multi_select_reply"](event)
            rows = event.answer.await_args.kwargs["reply_markup"].keyboard
            assert rows[-1][-1].text == "Готово", rows
            assert rows[0][0].text == (label if initial else "✅ " + label)


def check_standalone():
    """Проверяет полное имя ключа и безопасную подстановку кавычек."""
    for case in payload["standalone"]:
        key = case["key"]
        for value in ["Тема", {"value": "Тема"}, {"value": ["Тема"]}]:
            user_data[user_id] = {key: value}
            namespace = dict(globals(), all_user_vars={key: value})
            exec(dedent(case["code"]), namespace)
            assert user_data[user_id]["multi_select_variable"] == key
            assert user_data[user_id]["multi_select_full_node_id"] == ["Тема"]


check_standalone()
asyncio.run(check_helpers())
asyncio.run(check_goto())
asyncio.run(check_selection(payload["inline"], "node_456", "user_preferences",
                            "multi_select_node", "user_choices", "Опция 1"))
asyncio.run(check_selection(payload["reply"], "node_reply", "user_topics",
                            "reply_node", "topics", "Тема 1"))
