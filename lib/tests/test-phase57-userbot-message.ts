/**
 * @fileoverview Интеграционные тесты для узла userbot_message (фаза 57)
 *
 * Блок A: Базовая генерация
 * Блок B: Текст и форматирование
 * Блок C: Entity получатель
 * Блок D: Медиа
 * Блок E: Автопереход и saveMessageIdTo
 * Блок F: Сценарий "юзербот → бот → пользователь"
 * Блок G: FloodWait и ошибки
 */

import fs from 'fs';
import { execFileSync, execSync } from 'child_process';
import { generatePythonCode } from '../bot-generator.ts';

// ─── Утилиты ─────────────────────────────────────────────────────────────────

function makeCleanProject(nodes: any[]) {
  return {
    sheets: [{ id: 'sheet1', name: 'Test', nodes, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), viewState: { pan: { x: 0, y: 0 }, zoom: 100 } }],
    version: 2, activeSheetId: 'sheet1',
  };
}

function gen(project: unknown, label: string): string {
  return generatePythonCode(project as any, { botName: `Phase57_${label}`, userDatabaseEnabled: true, projectId: 1 });
}

function checkSyntax(code: string, label: string): { ok: boolean; error?: string } {
  const tmp = `_tmp_p57_${label}.py`;
  fs.writeFileSync(tmp, code, 'utf-8');
  try { execSync(`python -m py_compile ${tmp}`, { stdio: 'pipe' }); fs.unlinkSync(tmp); return { ok: true }; }
  catch (e: any) { try { fs.unlinkSync(tmp); } catch {} return { ok: false, error: e.stderr?.toString() ?? String(e) }; }
}

type R = { id: string; name: string; passed: boolean; note: string };
const results: R[] = [];

function test(id: string, name: string, fn: () => void) {
  try { fn(); results.push({ id, name, passed: true, note: 'OK' }); console.log(`  ✅ ${id}. ${name}`); }
  catch (e: any) { results.push({ id, name, passed: false, note: e.message }); console.log(`  ❌ ${id}. ${name}\n     → ${e.message}`); }
}

function ok(cond: boolean, msg: string) { if (!cond) throw new Error(msg); }
function syntax(code: string, label: string) { const r = checkSyntax(code, label); ok(r.ok, `Синтаксическая ошибка:\n${r.error}`); }

// ─── Вспомогательные функции ─────────────────────────────────────────────────

/** Создаёт узел userbot_message */
function makeUserbotMessageNode(id: string, opts: any = {}) {
  return {
    id, type: 'userbot_message' as any, position: { x: 0, y: 0 },
    data: {
      messageText: opts.messageText || 'Тест',
      formatMode: opts.formatMode || 'html',
      userbotEntity: opts.userbotEntity || '@test',
      attachedMedia: opts.attachedMedia || [],
      disableLinkPreview: opts.disableLinkPreview || false,
      saveMessageIdTo: opts.saveMessageIdTo || '',
      saveResponseIdTo: opts.saveResponseIdTo || '',
      saveResponseTextTo: opts.saveResponseTextTo || '',
      saveButtonsTo: opts.saveButtonsTo || '',
      responseStrategy: opts.responseStrategy || 'longest',
      responseFilterRegex: opts.responseFilterRegex || '',
      responseWaitSeconds: opts.responseWaitSeconds ?? 3,
      responseFloorMessageIdVar: opts.responseFloorMessageIdVar || '',
      autoTransitionTo: opts.autoTransitionTo || '',
      enableAutoTransition: !!opts.autoTransitionTo,
    },
  };
}

/** Создаёт message-узел */
function makeMessageNode(id: string, text = 'test') {
  return { id, type: 'message', position: { x: 0, y: 0 }, data: { messageText: text, buttons: [], keyboardType: 'none' } };
}

/** Создаёт command_trigger узел */
function makeCommandTrigger(id: string, cmd: string, target: string) {
  return { id, type: 'command_trigger', position: { x: 0, y: 0 }, data: { command: cmd, autoTransitionTo: target, enableAutoTransition: true, description: '', showInMenu: true, adminOnly: false, requiresAuth: false, buttons: [], keyboardType: 'none' } };
}

/** Создаёт incoming_message_trigger узел */
function makeIncomingMessageTrigger(id: string, target: string) {
  return { id, type: 'incoming_message_trigger', position: { x: 0, y: 0 }, data: { autoTransitionTo: target, enableAutoTransition: true } };
}

/** Создаёт set_variable узел */
function makeSetVariableNode(id: string, assignments: any[], autoTransitionTo = '') {
  return { id, type: 'set_variable', position: { x: 0, y: 0 }, data: { assignments, autoTransitionTo, enableAutoTransition: !!autoTransitionTo } };
}

// ─── Шапка ───────────────────────────────────────────────────────────────────

console.log('\n╔══════════════════════════════════════════════════════════════╗');
console.log('║   Фаза 57 — Узел userbot_message                            ║');
console.log('╚══════════════════════════════════════════════════════════════╝\n');

// ════════════════════════════════════════════════════════════════════════════
// БЛОК A: Базовая генерация
// ════════════════════════════════════════════════════════════════════════════

console.log('── Блок A: Базовая генерация ─────────────────────────────────────');

test('A01', 'userbot_message → генерируется handle_callback_', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1')]);
  const code = gen(p, 'a01');
  ok(code.includes('handle_callback_ub1'), 'handle_callback_ub1 должен быть в коде');
});

test('A02', 'содержит userbot_client.send_message', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1')]);
  const code = gen(p, 'a02');
  ok(code.includes('userbot_client.send_message'), 'userbot_client.send_message должен быть в коде');
});

test('A03', 'содержит replace_variables_in_text', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1')]);
  const code = gen(p, 'a03');
  ok(code.includes('replace_variables_in_text'), 'replace_variables_in_text должен быть в коде');
});

test('A04', 'содержит @dp.callback_query с nodeId', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1')]);
  const code = gen(p, 'a04');
  ok(code.includes('"ub1"'), 'callback_query с "ub1" должен быть в коде');
});

test('A05', 'содержит logging.info с "Userbot"', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1')]);
  const code = gen(p, 'a05');
  ok(code.includes('logging.info') && code.includes('Userbot'), 'logging.info с "Userbot" должен быть в коде');
});

test('A06', 'синтаксис Python OK (базовый userbot_message)', () => {
  const p = makeCleanProject([
    makeCommandTrigger('cmd1', '/start', 'ub1'),
    makeUserbotMessageNode('ub1'),
  ]);
  syntax(gen(p, 'a06'), 'a06');
});

test('A07', 'содержит импорт Telethon (from telethon import TelegramClient)', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1')]);
  const code = gen(p, 'a07');
  ok(code.includes('from telethon') || code.includes('TelegramClient'), 'Импорт Telethon должен быть в коде');
});

test('A08', 'содержит инициализацию userbot_client (StringSession)', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1')]);
  const code = gen(p, 'a08');
  ok(code.includes('StringSession'), 'StringSession должен быть в коде');
});

test('A09', 'содержит userbot_client.connect() в main', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1')]);
  const code = gen(p, 'a09');
  ok(code.includes('userbot_client.connect'), 'userbot_client.connect должен быть в коде');
});

test('A10', 'содержит userbot_client.disconnect() в finally', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1')]);
  const code = gen(p, 'a10');
  ok(code.includes('userbot_client.disconnect'), 'userbot_client.disconnect должен быть в коде');
});

/** Проверяет адаптер объектов сценария без создания дополнительной сессии Telethon. */
test('A13', 'общий клиент возвращает объекты кнопок и поддерживает чтение inline-предложений', () => {
  const code = gen(makeCleanProject([makeUserbotMessageNode('ub1')]), 'a13');
  ok(code.includes('async def inline_query(self, bot, query)'), 'Нужно чтение inline-предложений');
  ok(code.includes('SimpleNamespace(**button, click=click)'), 'Кнопка должна иметь метод click');
  ok(code.includes('message["buttons"] = [row.buttons for row in rows]'), 'Сценарий получает объекты вместо словарей');
  ok(code.includes('payload.get("code", "BROKER_UNAVAILABLE")'), 'Ошибка должна содержать безопасный код');
  syntax(code, 'a13');
});

test('A11', 'общая сессия передаёт типизированную отправку и возвращает ответы', () => {
  const code = gen(makeCleanProject([makeUserbotMessageNode('ub1', { saveResponseIdTo: 'answer' })]), 'a11');
  const source = code.slice(code.indexOf('import base64 as _project_telegram_base64'), code.indexOf('userbot_client = _ProjectTelegramBridge()'));
  ok(source.includes('class _ProjectTelegramBridge'), 'Адаптер должен входить в конфигурацию');
  ok(code.includes('_shared_responses = sent.responses'), 'Ответ должен браться из одной команды отправки');
  syntax(code, 'a11');
  execFileSync('python', ['-'], { input: `
import asyncio, os, re, sys
from types import SimpleNamespace
sys.modules["aiohttp"] = SimpleNamespace()
os.environ.update(PROJECT_ID="12", BOT_TOKEN_ID="34", PROJECT_TELEGRAM_API_BASE="http://bridge.invalid", PROJECT_TELEGRAM_RUNNER_KEY="test")
TOKEN_ID = 0
${source}

async def verify():
    bridge = _ProjectTelegramBridge()
    try:
        bridge.add_event_handler(None, object())
    except ValueError:
        pass
    else:
        raise AssertionError("Неподдерживаемая подписка не должна молча игнорироваться")
    assert bridge._endpoint == "http://bridge.invalid/internal/project-telegram/12/34/execute"
    calls = []

    async def execute(operation, **args):
        calls.append((operation, args))
        if operation == "status":
            return {"authorized": True}
        return {"id": 1, "responses": [{"id": 2, "text": "ответ"}]}

    bridge._execute = execute
    await bridge.connect()
    assert await bridge.is_user_authorized()
    sent = await bridge.send_message("me", "текст", wait_seconds=30)
    assert sent.id == 1 and sent.responses[0].id == 2
    assert calls[-1][0] == "send_message" and calls[-1][1]["wait_seconds"] == 25
    assert bridge.choose_response(sent.responses, "last").text == "ответ"
    await bridge.disconnect()
    assert not bridge.is_connected()
    assert len(calls) == 2

asyncio.run(verify())
` });
});

/** Проверяет доставку событий и фильтры настоящих builders без подключения Telegram. */
test('A14', 'общий клиент подписывает NewMessage и MessageEdited одним потоком', () => {
  const code = gen(makeCleanProject([makeUserbotMessageNode('ub1')]), 'a14');
  const source = code.slice(code.indexOf('import base64 as _project_telegram_base64'), code.indexOf('userbot_client = _ProjectTelegramBridge()'));
  syntax(code, 'a14');
  execFileSync('python', ['-'], { input: `
import asyncio, os, re, logging
from types import SimpleNamespace
from telethon import events
os.environ.update(PROJECT_ID="12", BOT_TOKEN_ID="34", PROJECT_TELEGRAM_API_BASE="http://bridge.invalid", PROJECT_TELEGRAM_RUNNER_KEY="test")
TOKEN_ID = 0
${source}

async def verify():
    bridge = _ProjectTelegramBridge()
    calls, delivered = [], []
    queue = asyncio.Queue()
    async def execute(operation, **args):
        calls.append((operation, args))
        if operation == "status": return {"authorized": True}
        assert operation == "events_poll"
        if args["wait_seconds"] == 0:
            return {"cursor": 1, "events": [], "resolved_targets": {"@chat": 7}}
        return await queue.get()
    bridge._execute = execute
    @bridge.on(events.NewMessage(chats="@chat", incoming=True, pattern="hello"))
    async def on_new(event): delivered.append(("new", event.chat_id, event.pattern_match.group()))
    async def on_edit(event): delivered.append(("edited", event.message.text))
    bridge.add_event_handler(on_edit, events.MessageEdited(chats=7))
    extra = events.MessageEdited(chats=99)
    bridge.add_event_handler(on_edit, extra)
    assert bridge.remove_event_handler(on_edit, extra) == 1
    assert len(bridge._event_handlers) == 2
    await bridge.connect()
    assert bridge._event_ready.is_set()
    def event(kind, text, out=False):
        return {"kind": kind, "chat_id": 7, "message": {"id": 2, "sender_id": 9, "text": text, "out": out}}
    await queue.put({"cursor": 5, "resolved_targets": {"@chat": 7}, "events": [
        event("new", "hello world"), event("new", "ignored"), event("new", "hello", True), event("edited", "changed")
    ]})
    for _ in range(20):
        if len(delivered) == 2: break
        await asyncio.sleep(0)
    assert delivered == [("new", 7, "hello"), ("edited", "changed")], delivered
    assert bridge.remove_event_handler(on_new) == 1
    await bridge.ensure_event_subscription()
    await bridge.disconnect()
    assert bridge._event_task is None
    assert all(name != "get_messages" for name, _ in calls)
    bridge._connected = True
    bridge._event_failure = RuntimeError("CURSOR_EXPIRED")
    try:
        await bridge.ensure_event_subscription()
    except RuntimeError as error:
        assert str(error) == "CURSOR_EXPIRED"
    else:
        raise AssertionError("Ошибка потока должна сохраняться до явного изменения подписки")
    bridge._connected = False
asyncio.run(verify())
` });
});

/** Проверяет ограниченное восстановление курсора без истории и маскировки других ошибок. */
test('A15', 'истёкший курсор обновляет подписку один раз и доставляет только новые события', () => {
  const code = gen(makeCleanProject([makeUserbotMessageNode('ub1')]), 'a15');
  const source = code.slice(code.indexOf('import base64 as _project_telegram_base64'), code.indexOf('userbot_client = _ProjectTelegramBridge()'));
  syntax(code, 'a15');
  execFileSync('python', ['-'], { input: `
import asyncio, os, re, logging
from types import SimpleNamespace
from telethon import events
os.environ.update(PROJECT_ID="12", BOT_TOKEN_ID="34", PROJECT_TELEGRAM_API_BASE="http://bridge.invalid", PROJECT_TELEGRAM_RUNNER_KEY="test")
TOKEN_ID = 0
${source}

async def verify(initial_cursor, failure, second_failure=False, active=False):
    bridge = _ProjectTelegramBridge()
    bridge._event_cursor = initial_cursor
    calls, delivered = [], []
    queue = asyncio.Queue()
    expired = asyncio.Event()
    async def execute(operation, **args):
        assert operation == "events_poll", operation
        calls.append(args)
        if active and len(calls) == 1:
            return {"cursor": initial_cursor, "events": [], "resolved_targets": {"@chat": 7}}
        step = len(calls) - int(active)
        if step == 1:
            if active:
                await expired.wait()
            raise _ProjectTelegramRequestError(operation, failure, 409)
        if step == 2:
            assert args["after"] == 0 and args["wait_seconds"] == 0
            assert not bridge._event_ready.is_set()
            if second_failure:
                raise _ProjectTelegramRequestError(operation, failure, 409)
            return {"cursor": 50, "events": [], "resolved_targets": {"@chat": 7}}
        assert args["after"] in (50, 51)
        return await queue.get()
    bridge._execute = execute
    async def on_new(event):
        delivered.append(event.message.text)
    bridge.add_event_handler(on_new, events.NewMessage(chats="@chat", incoming=True))
    bridge._connected = True
    try:
        await bridge.ensure_event_subscription()
        if active:
            expired.set()
            for _ in range(20):
                if bridge._event_cursor == 50: break
                await asyncio.sleep(0)
            await bridge.ensure_event_subscription()
        if second_failure or failure != "EVENT_CURSOR_EXPIRED":
            raise AssertionError("Посторонняя или повторная ошибка не должна скрываться")
        assert bridge._event_cursor == 50 and not delivered
        await queue.put({"cursor": 51, "resolved_targets": {"@chat": 7}, "events": [{
            "kind": "new", "chat_id": 7,
            "message": {"id": 9, "sender_id": 7, "text": "новый ответ", "out": False}
        }]})
        for _ in range(20):
            if delivered: break
            await asyncio.sleep(0)
        assert delivered == ["новый ответ"], delivered
    except _ProjectTelegramRequestError as error:
        assert error.code == failure
        assert second_failure or failure != "EVENT_CURSOR_EXPIRED"
        assert len(calls) == (2 if second_failure else 1)
        assert not delivered
    finally:
        await bridge.disconnect()

async def main():
    # Старый курсор покрывает как перезапуск брокера, так и переполнение журнала.
    await verify(999, "EVENT_CURSOR_EXPIRED")
    await verify(2, "EVENT_CURSOR_EXPIRED")
    await verify(2, "EVENT_CURSOR_EXPIRED", active=True)
    await verify(999, "EVENT_CURSOR_EXPIRED", second_failure=True)
    await verify(999, "ACCOUNT_BUSY")
asyncio.run(main())
` });
});

test('A12', 'триггер редактирования получает объявление клиента без других узлов юзербота', () => {
  const code = gen(makeCleanProject([{
    id: 'edit-trigger', type: 'userbot_edit_trigger', position: { x: 0, y: 0 }, data: {},
  }]), 'a12');
  ok(code.includes('userbot_client = _ProjectTelegramBridge()'), 'Нужен условный клиент даже без отправки сообщения');
  ok(code.includes('@_subscribe_userbot_edit(events.MessageEdited()'), 'Триггер регистрируется через безопасный декоратор');
  syntax(code, 'a12');
});

// ════════════════════════════════════════════════════════════════════════════
// БЛОК B: Текст и форматирование
// ════════════════════════════════════════════════════════════════════════════

console.log('── Блок B: Текст и форматирование ────────────────────────────────');

test('B01', 'formatMode=html → _parse_mode = \'html\'', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { formatMode: 'html' })]);
  const code = gen(p, 'b01');
  ok(code.includes("_parse_mode = 'html'"), "_parse_mode = 'html' должен быть в коде");
});

test('B02', 'formatMode=markdown → _parse_mode = \'md\'', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { formatMode: 'markdown' })]);
  const code = gen(p, 'b02');
  ok(code.includes("_parse_mode = 'md'"), "_parse_mode = 'md' должен быть в коде");
});

test('B03', 'formatMode=none → _parse_mode = None', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { formatMode: 'none' })]);
  const code = gen(p, 'b03');
  ok(code.includes('_parse_mode = None'), '_parse_mode = None должен быть в коде');
});

test('B04', 'disableLinkPreview=true → link_preview=False', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { disableLinkPreview: true })]);
  const code = gen(p, 'b04');
  ok(code.includes('link_preview=False'), 'link_preview=False должен быть в коде');
});

test('B05', 'get_content используется при projectId', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { messageText: 'Привет мир' })]);
  const code = gen(p, 'b05');
  ok(code.includes('get_content'), 'get_content должен быть в коде при projectId');
});

// ════════════════════════════════════════════════════════════════════════════
// БЛОК C: Entity получатель
// ════════════════════════════════════════════════════════════════════════════

console.log('── Блок C: Entity получатель ─────────────────────────────────────');

test('C01', 'userbotEntity="@channel" → содержит @channel в коде', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { userbotEntity: '@channel' })]);
  const code = gen(p, 'c01');
  ok(code.includes('@channel'), '@channel должен быть в коде');
});

test('C02', 'userbotEntity="{chat_id}" → содержит replace_variables_in_text для entity', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { userbotEntity: '{chat_id}' })]);
  const code = gen(p, 'c02');
  ok(code.includes('{chat_id}'), '{chat_id} должен быть в коде');
  ok(code.includes('replace_variables_in_text'), 'replace_variables_in_text должен быть для entity');
});

test('C03', 'userbotEntity="me" → содержит "me"', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { userbotEntity: 'me' })]);
  const code = gen(p, 'c03');
  ok(code.includes('me'), '"me" должен быть в коде');
});

test('C04', 'userbotEntity="-1001234" → содержит -1001234', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { userbotEntity: '-1001234' })]);
  const code = gen(p, 'c04');
  ok(code.includes('-1001234'), '-1001234 должен быть в коде');
});

test('C05', 'get_content для entity при projectId', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { userbotEntity: '@target_channel' })]);
  const code = gen(p, 'c05');
  ok(code.includes('get_content') && code.includes('.entity'), 'get_content для entity должен быть в коде');
});

// ════════════════════════════════════════════════════════════════════════════
// БЛОК D: Медиа
// ════════════════════════════════════════════════════════════════════════════

console.log('── Блок D: Медиа ─────────────────────────────────────────────────');

test('D01', 'attachedMedia с /uploads/ → использует общий resolver', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { attachedMedia: ['/uploads/photo.jpg'] })]);
  const code = gen(p, 'd01');
  ok(code.includes('send_file'), 'send_file должен быть в коде');
  ok(code.includes('await resolve_media_original(_media_val)'), 'общий resolver должен использоваться в обработчике');
});

test('D02', 'attachedMedia с URL → содержит send_file и https://', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { attachedMedia: ['https://example.com/video.mp4'] })]);
  const code = gen(p, 'd02');
  ok(code.includes('send_file'), 'send_file должен быть в коде');
  ok(code.includes('https://example.com/video.mp4'), 'URL должен быть в коде');
});

test('D03', 'attachedMedia с несколькими файлами → содержит _album_files', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { attachedMedia: ['/uploads/a.jpg', '/uploads/b.jpg'] })]);
  const code = gen(p, 'd03');
  ok(code.includes('_album_files'), '_album_files должен быть в коде');
});

test('D04', 'без attachedMedia → содержит send_message (не send_file)', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { attachedMedia: [] })]);
  const code = gen(p, 'd04');
  ok(code.includes('send_message'), 'send_message должен быть в коде');
  // send_file не должен быть в блоке обработчика ub1
  const handlerIdx = code.indexOf('handle_callback_ub1');
  const handlerBlock = code.substring(handlerIdx, handlerIdx + 2000);
  ok(!handlerBlock.includes('send_file'), 'send_file НЕ должен быть в коде без медиа');
});

test('D05', 'синтаксис OK (с медиа)', () => {
  const p = makeCleanProject([
    makeCommandTrigger('cmd1', '/start', 'ub1'),
    makeUserbotMessageNode('ub1', { attachedMedia: ['/uploads/photo.jpg'] }),
  ]);
  syntax(gen(p, 'd05'), 'd05');
});

// ════════════════════════════════════════════════════════════════════════════
// БЛОК E: Автопереход и saveMessageIdTo
// ════════════════════════════════════════════════════════════════════════════

console.log('── Блок E: Автопереход и saveMessageIdTo ─────────────────────────');

test('E01', 'autoTransitionTo → содержит handle_callback_ целевого узла', () => {
  const p = makeCleanProject([
    makeUserbotMessageNode('ub1', { autoTransitionTo: 'msg1' }),
    makeMessageNode('msg1'),
  ]);
  const code = gen(p, 'e01');
  ok(code.includes('handle_callback_msg1'), 'handle_callback_msg1 должен быть в коде');
});

test('E02', 'autoTransitionTo → содержит FakeCallbackQuery', () => {
  const p = makeCleanProject([
    makeUserbotMessageNode('ub1', { autoTransitionTo: 'msg1' }),
    makeMessageNode('msg1'),
  ]);
  const code = gen(p, 'e02');
  ok(code.includes('FakeCallbackQuery'), 'FakeCallbackQuery должен быть в коде');
});

test('E03', 'saveMessageIdTo → содержит set_user_var', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1', { saveMessageIdTo: 'last_msg_id' })]);
  const code = gen(p, 'e03');
  ok(code.includes('set_user_var'), 'set_user_var должен быть в коде');
});

test('E04', 'синтаксис OK (с автопереходом)', () => {
  const p = makeCleanProject([
    makeCommandTrigger('cmd1', '/start', 'ub1'),
    makeUserbotMessageNode('ub1', { autoTransitionTo: 'msg1', saveMessageIdTo: 'ub_msg_id' }),
    makeMessageNode('msg1', 'Получено!'),
  ]);
  syntax(gen(p, 'e04'), 'e04');
});

// ════════════════════════════════════════════════════════════════════════════
// БЛОК F: Сценарий "юзербот → бот → пользователь"
// ════════════════════════════════════════════════════════════════════════════

console.log('── Блок F: Сценарий "юзербот → бот → пользователь" ──────────────');

test('F01', 'полный сценарий генерируется без ошибок (синтаксис OK)', () => {
  // /start → userbot_message (отправляет видео боту) → incoming_message_trigger → set_variable → message (пользователю)
  const p = makeCleanProject([
    makeCommandTrigger('cmd1', '/start', 'ub1'),
    makeUserbotMessageNode('ub1', {
      messageText: 'Видео для бота',
      userbotEntity: '@my_bot',
      attachedMedia: ['/uploads/video.mp4'],
      autoTransitionTo: '',
    }),
    makeIncomingMessageTrigger('imt1', 'sv1'),
    makeSetVariableNode('sv1', [{ id: 'a1', variable: 'file_id', value: '{incoming_file_id}', mode: 'text' }], 'msg1'),
    makeMessageNode('msg1', 'Ваш файл: {file_id}'),
  ]);
  syntax(gen(p, 'f01'), 'f01');
});

test('F02', 'userbot_message содержит send_file к боту', () => {
  const p = makeCleanProject([
    makeCommandTrigger('cmd1', '/start', 'ub1'),
    makeUserbotMessageNode('ub1', {
      userbotEntity: '@my_bot',
      attachedMedia: ['/uploads/video.mp4'],
    }),
  ]);
  const code = gen(p, 'f02');
  ok(code.includes('send_file'), 'send_file должен быть в коде');
  ok(code.includes('@my_bot'), '@my_bot должен быть в коде');
});

test('F03', 'incoming_message_trigger middleware генерируется', () => {
  const p = makeCleanProject([
    makeUserbotMessageNode('ub1', { userbotEntity: '@my_bot' }),
    makeIncomingMessageTrigger('imt1', 'msg1'),
    makeMessageNode('msg1'),
  ]);
  const code = gen(p, 'f03');
  ok(code.includes('incoming_message_trigger_imt1_middleware'), 'incoming_message_trigger_imt1_middleware должен быть в коде');
});

test('F04', 'message содержит handle_callback_ для отправки пользователю', () => {
  const p = makeCleanProject([
    makeCommandTrigger('cmd1', '/start', 'ub1'),
    makeUserbotMessageNode('ub1', { autoTransitionTo: 'msg1' }),
    makeMessageNode('msg1', 'Результат для пользователя'),
  ]);
  const code = gen(p, 'f04');
  ok(code.includes('handle_callback_msg1'), 'handle_callback_msg1 должен быть в коде');
});

test('F05', 'несколько userbot_message нод → все генерируются', () => {
  const p = makeCleanProject([
    makeUserbotMessageNode('ub1', { userbotEntity: '@channel1', messageText: 'Первое' }),
    makeUserbotMessageNode('ub2', { userbotEntity: '@channel2', messageText: 'Второе' }),
    makeUserbotMessageNode('ub3', { userbotEntity: '@channel3', messageText: 'Третье' }),
  ]);
  const code = gen(p, 'f05');
  ok(code.includes('handle_callback_ub1'), 'handle_callback_ub1 должен быть в коде');
  ok(code.includes('handle_callback_ub2'), 'handle_callback_ub2 должен быть в коде');
  ok(code.includes('handle_callback_ub3'), 'handle_callback_ub3 должен быть в коде');
});

// ════════════════════════════════════════════════════════════════════════════
// БЛОК G: FloodWait и ошибки
// ════════════════════════════════════════════════════════════════════════════

console.log('── Блок G: FloodWait и ошибки ────────────────────────────────────');

test('G01', 'содержит FloodWaitError обработку', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1')]);
  const code = gen(p, 'g01');
  ok(code.includes('FloodWait'), 'FloodWait обработка должна быть в коде');
});

test('G02', 'содержит asyncio.sleep для retry', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1')]);
  const code = gen(p, 'g02');
  ok(code.includes('asyncio.sleep'), 'asyncio.sleep должен быть в коде для retry');
});

test('G03', 'содержит logging.error', () => {
  const p = makeCleanProject([makeUserbotMessageNode('ub1')]);
  const code = gen(p, 'g03');
  ok(code.includes('logging.error'), 'logging.error должен быть в коде');
});

// ════════════════════════════════════════════════════════════════════════════
// БЛОК H: saveButtonsTo — кнопки из соседних сообщений
// ════════════════════════════════════════════════════════════════════════════

console.log('── Блок H: saveButtonsTo ─────────────────────────────────────────');

test('H01', 'saveButtonsTo ищет кнопки в других сообщениях при longest', () => {
  const p = makeCleanProject([
    makeUserbotMessageNode('ub1', {
      userbotEntity: '@litebitbit_bot',
      saveResponseIdTo: 'resp_id',
      saveResponseTextTo: 'resp_text',
      saveButtonsTo: 'buttons_json',
      responseStrategy: 'longest',
    }),
  ]);
  const code = gen(p, 'h01');
  syntax(code, 'h01');
  ok(code.includes('_btns_src_msg'), '_btns_src_msg должен быть в коде');
  ok(code.includes('Кнопки взяты из сообщения'), 'fallback поиск кнопок должен логироваться');
  ok(code.includes('set_user_var(user_id, "buttons_json"'), 'buttons_json должен сохраняться');
});

// ════════════════════════════════════════════════════════════════════════════
// Блок I: regex_match — правки и склейка текста
// ════════════════════════════════════════════════════════════════════════════

console.log('── Блок I: regex_match ───────────────────────────────────────────');

test('I01', 'regex_match собирает MessageEdited и склеивает saveResponseTextTo', () => {
  const p = makeCleanProject([
    makeUserbotMessageNode('ub_crazy_addr', {
      userbotEntity: '@BTCrzyBOT',
      saveResponseIdTo: 'crazy_resp5',
      saveResponseTextTo: 'crazy_text',
      responseStrategy: 'regex_match',
      responseFilterRegex: 'К оплате',
      responseWaitSeconds: 10,
    }),
  ]);
  const code = gen(p, 'i01');
  syntax(code, 'i01');
  ok(code.includes('events.MessageEdited(chats=_resp_entity)'), 'MessageEdited для regex_match');
  ok(code.includes('_pool[-2]'), 'предпоследнее сообщение как заявка');
  ok(code.includes('Информация по заявке'), 'приоритет сообщения заявки');
});

test('I02', 'regex_match учитывает edit меню (id <= sent) при совпадении regex', () => {
  const p = makeCleanProject([
    makeUserbotMessageNode('ub_cf_amount', {
      userbotEntity: '@Crypto_Flow_exchange_bot',
      saveResponseIdTo: 'cf_resp2',
      saveResponseTextTo: 'cf_text',
      responseStrategy: 'regex_match',
      responseFilterRegex: '[Пп]олучите|Предварительный',
      responseWaitSeconds: 4,
    }),
  ]);
  const code = gen(p, 'i02');
  syntax(code, 'i02');
  ok(code.includes('_resp_accept_'), 'функция _resp_accept для фильтрации');
  ok(code.includes('_floor_id <= _mid <= _sent_id'), 'edit меню включая id==floor в диапазоне floor..sent');
  ok(code.includes('_best_id'), 'выбор самого нового regex-совпадения');
});

test('I03', 'responseFloorMessageIdVar задаёт нижнюю границу _floor_id', () => {
  const p = makeCleanProject([
    makeUserbotMessageNode('ub_sanchez_amt', {
      userbotEntity: '@Sanchez_exchange_bot',
      saveMessageIdTo: 'ub_sent_msg_id',
      saveResponseIdTo: 'sanchez_deal_resp',
      saveResponseTextTo: 'sanchez_deal_text',
      responseStrategy: 'regex_match',
      responseFilterRegex: '[Пп]олучаете.*BTC',
      responseWaitSeconds: 16,
      responseFloorMessageIdVar: 'ub_sent_msg_id',
    }),
  ]);
  const code = gen(p, 'i03');
  syntax(code, 'i03');
  ok(code.includes('_floor_id = _sent_id'), 'базовая граница = sent_id');
  ok(code.includes('ub_sent_msg_id'), 'чтение переменной floor');
  ok(code.includes('_floor_id = min(_sent_id, _floor_candidate)'), 'floor не выше sent');
});

// ════════════════════════════════════════════════════════════════════════════
// Блок J: responseStrategy = 'last'
// ════════════════════════════════════════════════════════════════════════════

console.log('── Блок J: responseStrategy = last ─────────────────────────────────');

test('J01', 'responseStrategy=last → содержит _resp_collected_msgs и asyncio.sleep вместо Future', () => {
  const p = makeCleanProject([
    makeUserbotMessageNode('ub_lucky_start', {
      userbotEntity: '@LuckyExchange_Bot',
      saveResponseIdTo: 'lucky_resp1',
      responseStrategy: 'last',
      responseWaitSeconds: 10,
    }),
  ]);
  const code = gen(p, 'j01');
  ok(code.includes('_resp_collected_msgs'), '_resp_collected_msgs должен быть в коде для стратегии last');
  ok(code.includes('asyncio.sleep(10)'), 'asyncio.sleep(10) должен быть в коде для стратегии last');
  ok(code.includes('_resp_collected_msgs[-1]'), '_resp_collected_msgs[-1] должен быть в коде для стратегии last');
  ok(code.includes('_bot_msgs[-1] if _bot_msgs else None'), '_bot_msgs[-1] fallback должен быть в коде для стратегии last');
  ok(!code.includes('asyncio.wait_for(_resp_future'), 'asyncio.wait_for(_resp_future) НЕ должен быть в коде для стратегии last');
});

test('J02', 'синтаксис OK (responseStrategy=last)', () => {
  const p = makeCleanProject([
    makeCommandTrigger('cmd1', '/start', 'ub_lucky'),
    makeUserbotMessageNode('ub_lucky', {
      messageText: '/start',
      userbotEntity: '@LuckyExchange_Bot',
      saveResponseIdTo: 'lucky_resp',
      responseStrategy: 'last',
      responseWaitSeconds: 10,
      autoTransitionTo: 'msg1',
    }),
    makeMessageNode('msg1', 'Готово'),
  ]);
  syntax(gen(p, 'j02'), 'j02');
});

// ════════════════════════════════════════════════════════════════════════════
// Итоги
// ════════════════════════════════════════════════════════════════════════════

console.log('\n══════════════════════════════════════════════════════════════════');
const passed = results.filter(r => r.passed).length;
const failed = results.filter(r => !r.passed).length;
console.log(`\n📊 Итого: ${passed} ✅ / ${failed} ❌ из ${results.length} тестов`);

if (failed > 0) {
  console.log('\n❌ Провалены:');
  results.filter(r => !r.passed).forEach(r => console.log(`   ${r.id}. ${r.name}: ${r.note}`));
  process.exit(1);
}

console.log('\n✅ Все тесты фазы 57 (userbot_message) пройдены!\n');
