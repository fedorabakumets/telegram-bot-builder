"""@fileoverview Исполняет сгенерированную раскладку средствами aiogram без Telegram API."""

import ast
import asyncio
import json
import logging
import sys
from types import SimpleNamespace

from aiogram import types
from aiogram.types import InlineKeyboardButton, KeyboardButton
from aiogram.utils.keyboard import InlineKeyboardBuilder, ReplyKeyboardBuilder


def replace_variables_in_text(value, *_):
    """Возвращает буквальные подписи, так как тест не использует переменные."""
    return value


async def init_all_user_vars(_):
    """Подставляет заявленный пустой набор переменных без базы данных."""
    return {}


async def answer():
    """Имитирует подтверждение callback без сетевого вызова."""


async def execute_handler(source, name, scope):
    """Запускает выбранный обработчик и перехватывает переданную ему клавиатуру."""
    tree = ast.parse(source)
    handler = next(node for node in tree.body if isinstance(node, ast.AsyncFunctionDef) and node.name == name)
    handler.decorator_list.clear()
    exec(compile(ast.Module(body=[handler], type_ignores=[]), "generated-handler.py", "exec"), scope)

    async def edit_reply_markup(*, reply_markup):
        """Сохраняет фактическую раскладку вместо отправки запроса Telegram."""
        scope["keyboard"] = reply_markup

    callback = SimpleNamespace(from_user=SimpleNamespace(id=1), answer=answer,
                               message=SimpleNamespace(edit_reply_markup=edit_reply_markup))
    await scope[name](callback)


source = sys.stdin.read()
scope = {**globals(), "FSMContext": object, "user_id": 1, "all_user_vars": {}, "user_data": {}}
if len(sys.argv) > 1:
    asyncio.run(execute_handler(source, sys.argv[1], scope))
else:
    exec(compile(source, "generated-keyboard.py", "exec"), scope)

assert "keyboard" in scope, "Сгенерированный код не передал клавиатуру"
keyboard = scope["keyboard"]
rows = keyboard.inline_keyboard if hasattr(keyboard, "inline_keyboard") else keyboard.keyboard
print(json.dumps([[button.text for button in row] for row in rows]))
