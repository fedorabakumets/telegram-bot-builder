/** @fileoverview Фаза 102. Проверка действий динамических кнопок в Python с подменой транспорта Telegram. */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { it } from 'node:test';
import { generateKeyboard } from '../templates/keyboard/keyboard.renderer';
import type { DynamicButtonAfterClick } from '../../shared/schema/tables/dynamic-button-after-click';

/**
 * Создаёт клавиатуру с двумя динамическими рядами и отдельной статической кнопкой.
 * @param afterClick - Действие после выбора элемента
 * @returns Код формирования клавиатуры на Python
 */
function keyboard(afterClick: DynamicButtonAfterClick) {
  return generateKeyboard({
    keyboardType: 'inline', enableDynamicButtons: true,
    dynamicButtons: {
      afterClick, sourceVariable: 'items', arrayPath: '', columns: 2,
      textTemplate: 'Элемент {id}', callbackTemplate: 'item_{id}',
      styleMode: 'none', styleField: '', styleTemplate: '',
    },
    buttons: [{
      id: 'back', text: 'Назад', action: 'goto', target: 'back', buttonType: 'normal',
      skipDataCollection: false, hideAfterClick: false,
    }],
  });
}

/** Выполняем код с настоящими моделями aiogram без сетевых обращений. */
const scenario = String.raw`
import asyncio, json, logging, re, sys, time
from unittest.mock import AsyncMock, Mock, patch
from aiogram import types
from aiogram.methods import SendMessage, EditMessageReplyMarkup
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup
from aiogram.utils.keyboard import InlineKeyboardBuilder

bot, dp = Mock(), Mock()
program = json.load(sys.stdin)
exec(program.pop("middleware"))
user_id = 7
all_user_vars = {"items": [{"id": i} for i in [1, 2, 3]]}
user_data = {user_id: all_user_vars}

def replace_variables_in_text(template, variables, filters):
    return re.sub(r'\{(\w+)\}', lambda m: str(variables.get(m[1], m[0])), template)

async def send(mode, number, replace=False):
    scope = dict(globals())
    exec(program[mode], scope)
    keyboard = scope["keyboard"]
    method = SendMessage(chat_id=user_id, text="Меню", reply_markup=keyboard)
    if replace:
        method = EditMessageReplyMarkup(chat_id=user_id, message_id=number, reply_markup=keyboard)
    # Telegram возвращает копию разметки без внутренних атрибутов генератора.
    rows = keyboard.inline_keyboard
    assert [[b.callback_data for b in row] for row in rows] == [["item_1", "item_2"], ["item_3"], ["back"]]
    message = types.Message(message_id=number, date=1, chat=types.Chat(id=user_id, type="private"),
                            text="Меню", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))
    transport = AsyncMock(return_value=message)
    assert await _track_dynamic_keyboard(transport, bot, method) is message
    transport.assert_awaited_once()
    return message

async def click(message, callback, mode, removed=()):
    event = types.CallbackQuery(id="test", chat_instance="chat", data=callback, message=message,
                                from_user=types.User(id=user_id, is_bot=False, first_name="Тест"))
    handler = AsyncMock(return_value="продолжить")
    with patch.object(types.Message, "edit_reply_markup", new_callable=AsyncMock) as edit:
        if mode == "fail":
            edit.side_effect = RuntimeError("Telegram недоступен")
        assert await _dynamic_after_click(handler, event, {}) == "продолжить"
        handler.assert_awaited_once()
        forwarded = handler.await_args.args[0]
        assert forwarded.data == callback and forwarded.message.text == "Меню"
        assert forwarded.message.message_id == message.message_id
        if mode == "keep":
            edit.assert_not_awaited()
        elif mode == "fail":
            edit.assert_awaited_once()
        elif mode == "hide_keyboard":
            edit.assert_awaited_once_with(reply_markup=None)
        else:
            edit.assert_awaited_once()
            rows = edit.await_args.kwargs["reply_markup"].inline_keyboard
            expected = [[button for button in row if button.callback_data not in (*removed, callback)]
                        for row in message.reply_markup.inline_keyboard]
            assert rows == [row for row in expected if row], rows

async def check():
    # Одинаковые данные обратного вызова в разных сообщениях не смешивают правила.
    keep = await send("keep", 1)
    single = await send("hide_button", 2)
    whole = await send("hide_keyboard", 3)
    await click(keep, "item_2", "keep")
    await click(single, "back", "keep")
    await click(single, "item_2", "hide_button")
    # Повторный клик и устаревшие данные не возвращают уже удалённую кнопку.
    await click(single, "item_2", "keep")
    await click(single, "item_1", "hide_button", removed=("item_2",))
    await click(whole, "item_2", "hide_keyboard")
    await click(whole, "item_1", "keep")
    retry = await send("hide_button", 5)
    with patch.object(logging, "warning") as warning:
        await click(retry, "item_1", "fail")
        warning.assert_called_once()
    await click(retry, "item_1", "hide_button")
    # Замена разметки существующего сообщения отменяет предыдущее правило.
    await send("hide_keyboard", 6)
    replacement = await send("keep", 6, replace=True)
    await click(replacement, "item_1", "keep")
    await click(await send("hide_button", 4), "item_3", "hide_button")

asyncio.run(check())
`;

it('сохраняет сообщение и данные нажатия, скрывает одну кнопку или всю клавиатуру по настройке', () => {
  const middleware = readFileSync(new URL('../templates/middleware/dynamic-after-click.py.jinja2', import.meta.url), 'utf8');
  const python = existsSync('.venv/bin/python') ? '.venv/bin/python' : 'python';
  execFileSync(python, ['-X', 'utf8', '-c', scenario], {
    input: JSON.stringify({
      middleware, keep: keyboard('keep'), hide_button: keyboard('hide_button'), hide_keyboard: keyboard('hide_keyboard'),
    }),
  });
});
