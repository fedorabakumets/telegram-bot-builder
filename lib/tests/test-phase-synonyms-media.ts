/** @fileoverview Исполнение обработчиков старых синонимов и сохранения медиа в Python. */
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateSynonymHandlers } from '../templates/synonyms/synonyms.renderer';
import { nodesWithCommandSynonym, nodesWithStartSynonym, nodesWithMessageSynonym } from '../templates/synonyms/synonyms.fixture';
import { generateMediaSaveVars } from '../templates/database/media-save-vars/media-save-vars.renderer';

/**
 * Проверяет сгенерированный Python без сетевых обращений.
 * @param source - Обработчики и воспроизводимый сценарий проверки.
 */
function run(source: string) {
  execFileSync('python', ['-X', 'utf8', '-'], { input: source, stdio: ['pipe', 'inherit', 'inherit'] });
}

test('Синонимы старых узлов вызывают исходную функцию или сообщают об отсутствии команды', () => {
  const handlers = generateSynonymHandlers([
    ...nodesWithStartSynonym, ...nodesWithCommandSynonym,
    { ...nodesWithMessageSynonym[0], data: { ...nodesWithMessageSynonym[0].data, synonyms: ['Меню "А"'] } },
  ]);
  assert.ok(handlers.includes('start_handler') && handlers.includes('help_handler'));
  run(`
from __future__ import annotations
from types import SimpleNamespace
import asyncio, logging
handlers, calls = [], []
dp = SimpleNamespace(message=lambda predicate: lambda handler: handlers.append((predicate, handler)) or handler)
async def answer(text): calls.append(text)
async def start_handler(message): calls.append("старт")
async def handle_callback_msg_1(callback, state):
    assert callback.data == "msg_1" and callback.from_user.id == 1
    await callback.answer()
    await callback.answer("Подтверждение", show_alert=True)
    calls.append("меню")
${handlers}
async def run():
    for text in ['ПРИВЕТ', 'Hello', 'Помощь', 'меню "А"', 'мимо', None]:
        msg = SimpleNamespace(text=text, from_user=SimpleNamespace(id=1), answer=answer)
        for predicate, handler in handlers:
            if predicate(msg): await handler(msg)
    assert calls == ['старт', 'старт', 'Команда /help временно недоступна', 'меню'], calls
asyncio.run(run())
`);
});

test('Запись всех четырёх медиа в БД зависит от настройки, кавычки URL не ломают Python', () => {
  const values = {
    imageUrl: 'https://example.org/a"b',
    documentUrl: 'https://example.org/d',
    videoUrl: 'https://example.org/v',
    audioUrl: 'https://example.org/s',
  };
  const expected = Object.fromEntries(Object.entries(values).map(([field, value]) => [
    field.replace('Url', '_url_abc'), value,
  ]));
  for (const enabled of [true, false]) {
    const code = generateMediaSaveVars({ ...values, nodeId: 'abc', userDatabaseEnabled: enabled, indentLevel: '    ' });
    assert.equal(code.includes('await update_user_data_in_db'), enabled);
    run(`
from types import SimpleNamespace
import asyncio
user_data, writes = {1: {'city': 'Омск'}}, []
message = SimpleNamespace(from_user=SimpleNamespace(id=1))
async def update_user_data_in_db(uid, key, value):
    assert uid == 1
    writes.append((key, value))
async def save():
${code}
asyncio.run(save())
expected = ${JSON.stringify(expected)}
assert user_data[1] == {'city': 'Омск', **expected}
assert writes == ${enabled ? 'list(expected.items())' : '[]'}, writes
`);
  }
});
