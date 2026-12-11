/**
 * @fileoverview Фаза — HTTP Request узел
 *
 * Тестирует генерацию Python-кода для узла http_request:
 *  A. Базовая генерация (10 тестов)
 *  B. HTTP методы (10 тестов)
 *  C. Заголовки (10 тестов)
 *  D. Тело запроса (10 тестов)
 *  E. Сохранение ответа (10 тестов)
 *  F. Таймаут (8 тестов)
 *  G. Логирование (8 тестов)
 *  H. Автопереход (10 тестов)
 *  I. Интеграция с полным проектом (12 тестов)
 *  J. Граничные случаи (10 тестов)
 *  K. Регрессия — отсутствие дублей обработчиков (5 тестов)
 *  L. Dot-notation переменные (4 теста)
 *  M. Автосохранение скалярных полей ответа (4 теста)
 *  N. Пагинация (9 тестов)
 *  O. Извлечение по JSON-пути (8 тестов)
 *  P. XML формат ответа (12 тестов)
 *  Q. Batch mode — параллельные запросы (10 тестов)
 *  R. Env бота и Auth Bearer с {VAR} (6 тестов)
 */

import fs from 'fs';
import { execFileSync, execSync } from 'child_process';
import { generatePythonCode } from '../bot-generator.ts';
import { HTTP_REQUEST_METHODS } from '@shared/api-collections/types';
import { generateHandleUserInput } from '../templates/handle-user-input/handle-user-input.renderer';
import { validParamsDefault as inputState } from '../templates/handle-user-input/handle-user-input.fixture';
import { generateMultiSelectReply } from '../templates/keyboard-handlers/handlers/multi-select-reply/multi-select-reply.renderer';
import { validParamsBasic as replyState } from '../templates/keyboard-handlers/handlers/multi-select-reply/multi-select-reply.fixture';

// ─── Вспомогательные узлы ────────────────────────────────────────────────────

/**
 * Создаёт узел типа http_request
 * @param id - Идентификатор узла
 * @param data - Дополнительные данные узла
 */
function makeHttpRequestNode(id: string, data: Record<string, any> = {}) {
  return {
    id,
    type: 'http_request',
    position: { x: 400, y: 0 },
    data: {
      httpRequestUrl: 'https://api.example.com/data',
      httpRequestMethod: 'GET',
      httpRequestTimeout: 30,
      httpRequestResponseVariable: 'response',
      httpRequestStatusVariable: '',
      httpRequestHeaders: '',
      httpRequestBody: '',
      autoTransitionTo: '',
      ...data,
    },
  };
}

/**
 * Создаёт узел типа start
 * @param id - Идентификатор узла
 */
function makeStartNode(id = 'start1') {
  return {
    id,
    type: 'start',
    position: { x: 0, y: 0 },
    data: { command: '/start', messageText: 'Привет', keyboardType: 'none', buttons: [] },
  };
}

/**
 * Создаёт узел типа message
 * @param id - Идентификатор узла
 * @param text - Текст сообщения
 */
function makeMessageNode(id: string, text = 'Ответ') {
  return {
    id,
    type: 'message',
    position: { x: 400, y: 0 },
    data: { messageText: text, buttons: [], keyboardType: 'none', formatMode: 'none', markdown: false },
  };
}

/**
 * Создаёт узел типа command_trigger
 * @param id - Идентификатор узла
 * @param command - Команда бота
 * @param targetId - ID целевого узла
 */
function makeCommandTriggerNode(id: string, command: string, targetId: string) {
  return {
    id,
    type: 'command_trigger',
    position: { x: 0, y: 0 },
    data: {
      command,
      description: 'Команда',
      showInMenu: true,
      adminOnly: false,
      requiresAuth: false,
      autoTransitionTo: targetId,
      buttons: [],
      keyboardType: 'none',
    },
  };
}

/**
 * Создаёт узел типа condition
 * @param id - Идентификатор узла
 * @param variable - Переменная условия
 * @param branches - Ветки условия
 */
function makeConditionNode(id: string, variable: string, branches: any[]) {
  return {
    id,
    type: 'condition',
    position: { x: 0, y: 0 },
    data: { variable, branches },
  };
}

// ─── Утилиты генерации ───────────────────────────────────────────────────────

/**
 * Создаёт минимальный project.json с заданными узлами
 * @param nodes - Массив узлов
 * @param userDatabaseEnabled - Включить БД
 */
function makeCleanProject(nodes: any[], userDatabaseEnabled = false) {
  return {
    version: 2,
    activeSheetId: 'sheet-hr',
    userDatabaseEnabled,
    sheets: [{
      id: 'sheet-hr',
      name: 'Основной поток',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      viewState: { zoom: 1, position: { x: 0, y: 0 } },
      nodes,
    }],
  };
}

/**
 * Генерирует Python-код из проекта
 * @param project - Объект проекта
 * @param label - Метка для имени бота
 */
function gen(project: any, label: string): string {
  return generatePythonCode(project, {
    botName: `HttpReq_${label}`,
    userDatabaseEnabled: false,
    });
}

/**
 * Генерирует Python-код с включённой БД
 * @param project - Объект проекта
 * @param label - Метка для имени бота
 */
function genDB(project: any, label: string): string {
  return generatePythonCode(project, {
    botName: `HttpReqDB_${label}`,
    userDatabaseEnabled: true,
    });
}

/**
 * Проверяет синтаксис Python-кода через py_compile
 * @param code - Python-код
 * @param label - Метка для временного файла
 */
function checkSyntax(code: string, label: string): { ok: boolean; error?: string } {
  const tmp = `_tmp_hr_${label}.py`;
  fs.writeFileSync(tmp, code, 'utf-8');
  try {
    execSync(`python -m py_compile ${tmp}`, { stdio: 'pipe' });
    fs.unlinkSync(tmp);
    return { ok: true };
  } catch (e: any) {
    const err = e.stderr?.toString() ?? String(e);
    try { fs.unlinkSync(tmp); } catch {}
    return { ok: false, error: err };
  }
}

// ─── Тест-раннер ─────────────────────────────────────────────────────────────

/** Результат одного теста */
type Result = { id: string; name: string; passed: boolean; note: string };
const results: Result[] = [];

/**
 * Запускает один тест и записывает результат
 * @param id - Идентификатор теста
 * @param name - Название теста
 * @param fn - Тело теста
 */
function test(id: string, name: string, fn: () => void) {
  try {
    fn();
    results.push({ id, name, passed: true, note: 'OK' });
    console.log(`  ✅ ${id}. ${name}`);
  } catch (e: any) {
    results.push({ id, name, passed: false, note: e.message });
    console.log(`  ❌ ${id}. ${name}\n     → ${e.message}`);
  }
}

/**
 * Утверждение — бросает ошибку если условие ложно
 * @param cond - Условие
 * @param msg - Сообщение об ошибке
 */
function ok(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

/**
 * Проверяет синтаксис Python и бросает ошибку при неудаче
 * @param code - Python-код
 * @param label - Метка для временного файла
 */
function syntax(code: string, label: string) {
  const r = checkSyntax(code, label);
  ok(r.ok, `Синтаксическая ошибка Python:\n${r.error}`);
}

// ═══════════════════════════════════════════════════════════════════════════════
// ЗАГОЛОВОК
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n╔══════════════════════════════════════════════════════════════╗');
console.log('║       Фаза — HTTP Request узел                              ║');
console.log('╚══════════════════════════════════════════════════════════════╝\n');

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК A: Базовая генерация
// ═══════════════════════════════════════════════════════════════════════════════

console.log('── Блок A: Базовая генерация ────────────────────────────────────');

test('A01', '@dp.callback_query(lambda c: c.data == "nodeId") присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'A01');
  ok(code.includes('@dp.callback_query(lambda c: c.data == "http1")'),
    '@dp.callback_query с nodeId "http1" не найден');
});

test('A02', 'async def handle_callback_<safeName> присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'A02');
  ok(code.includes('async def handle_callback_http1('),
    'async def handle_callback_http1 не найдено');
});

test('A03', 'init_user_variables вызывается в обработчике', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'A03');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 1000);
  ok(fnBody.includes('init_user_variables'), 'init_user_variables не найден в теле обработчика');
});

test('A04', 'init_all_user_vars вызывается в обработчике', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'A04');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 1000);
  ok(fnBody.includes('init_all_user_vars'), 'init_all_user_vars не найден в теле обработчика');
});

test('A05', '_url = "https://api.example.com/data" присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'A05');
  ok(code.includes('_url = "https://api.example.com/data"'),
    '_url = "https://api.example.com/data" не найдено');
});

test('A06', 'replace_variables_in_text(_url, _all_vars, {}) присутствует (подстановка переменных в URL)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'A06');
  ok(code.includes('replace_variables_in_text(_url, _all_vars, {})'),
    'replace_variables_in_text(_url, _all_vars, {}) не найдено');
});

test('A07', '_response_data = None присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'A07');
  ok(code.includes('_response_data = None'), '_response_data = None не найдено');
});

test('A08', '_status_code = 0 присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'A08');
  ok(code.includes('_status_code = 0'), '_status_code = 0 не найдено');
});

test('A09', 'set_user_var(user_id, "response", _response_data) присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'A09');
  ok(code.includes('set_user_var(user_id, "response", _response_data)'),
    'set_user_var(user_id, "response", _response_data) не найдено');
});

test('A10', 'Синтаксис Python OK для базового GET узла', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'A10');
  syntax(code, 'A10');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК B: HTTP методы
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок B: HTTP методы ─────────────────────────────────────────');

test('B01', 'GET метод → _session.get( присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestMethod: 'GET' })]);
  const code = gen(p, 'B01');
  ok(code.includes('_session.get('), '_session.get( не найдено для GET метода');
});

test('B02', 'POST метод → _session.post( присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestMethod: 'POST' })]);
  const code = gen(p, 'B02');
  ok(code.includes('_session.post('), '_session.post( не найдено для POST метода');
});

test('B03', 'PUT метод → _session.put( присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestMethod: 'PUT' })]);
  const code = gen(p, 'B03');
  ok(code.includes('_session.put('), '_session.put( не найдено для PUT метода');
});

test('B04', 'PATCH метод → _session.patch( присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestMethod: 'PATCH' })]);
  const code = gen(p, 'B04');
  ok(code.includes('_session.patch('), '_session.patch( не найдено для PATCH метода');
});

test('B05', 'DELETE метод → _session.delete( присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestMethod: 'DELETE' })]);
  const code = gen(p, 'B05');
  ok(code.includes('_session.delete('), '_session.delete( не найдено для DELETE метода');
});

test('B06', 'GET метод → НЕТ _body_raw_str (тело не генерируется)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'GET',
    httpRequestBody: '{"key": "value"}',
  })]);
  const code = gen(p, 'B06');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 2000);
  ok(!fnBody.includes('_body_raw_str'), '_body_raw_str найдено для GET — тело не должно генерироваться');
});

test('B07', 'POST метод → ЕСТЬ _body_raw (тело генерируется)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestBody: '{"name": "test"}',
  })]);
  const code = gen(p, 'B07');
  ok(code.includes('_body_raw'), '_body_raw не найдено для POST с телом');
});

test('B08', 'PUT метод → ЕСТЬ _body_raw', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'PUT',
    httpRequestBody: '{"id": 1, "name": "updated"}',
  })]);
  const code = gen(p, 'B08');
  ok(code.includes('_body_raw'), '_body_raw не найдено для PUT с телом');
});

test('B09', 'PATCH метод → ЕСТЬ _body_raw', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'PATCH',
    httpRequestBody: '{"status": "active"}',
  })]);
  const code = gen(p, 'B09');
  ok(code.includes('_body_raw'), '_body_raw не найдено для PATCH с телом');
});

test('B10', 'Синтаксис OK для всех HTTP методов', () => {
  for (const method of HTTP_REQUEST_METHODS) {
    const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
      httpRequestMethod: method,
      httpRequestBody: method !== 'GET' && method !== 'DELETE' ? '{"key": "val"}' : '',
    })]);
    const code = gen(p, `B10_${method}`);
    const call = method === 'TRACE' ? 'request("TRACE",' : method.toLowerCase() + '(';
    ok(code.includes('_session.' + call), 'Метод ноды изменился при генерации: ' + method);
    syntax(code, `B10_${method}`);
  }
});

/** Кавычки и обратная косая черта из импортируемых полей остаются частью значения в Python. */
test('B11', 'Литералы HTTP-ноды сохраняют строки из OpenAPI', () => {
  const url = 'https://example.test/items/{item}';
  const headers = JSON.stringify({ 'X-Label': 'Коллекция "Склад" №1' });
  const query = JSON.stringify([{ key: 'товар', value: 'ряд "Б"' }]);
  const body = JSON.stringify({ text: 'Полка \\12' });
  const project = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST', httpRequestUrl: url, httpRequestHeaders: headers, httpRequestQueryParams: query, httpRequestBody: body,
  })]);
  const code = gen(project, 'B11');
  for (const field of [url, headers, query, body]) ok(code.includes(JSON.stringify(field)), 'Значение поля изменилось');
  ok(!code.includes('POST {_url}'), 'Журнал содержит адрес запроса');
  syntax(code, 'B11');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК C: Заголовки
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок C: Заголовки ───────────────────────────────────────────');

test('C01', 'Без заголовков → _headers = {} присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestHeaders: '' })]);
  const code = gen(p, 'C01');
  ok(code.includes('_headers = {}'), '_headers = {} не найдено при пустых заголовках');
});

test('C02', 'Без заголовков → НЕТ _headers_raw', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestHeaders: '' })]);
  const code = gen(p, 'C02');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 2000);
  ok(!fnBody.includes('_headers_raw'), '_headers_raw найдено при пустых заголовках — не должно быть');
});

test('C03', 'С заголовками → _headers_raw присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestHeaders: '{"Authorization": "Bearer token123"}',
  })]);
  const code = gen(p, 'C03');
  ok(code.includes('_headers_raw'), '_headers_raw не найдено при заданных заголовках');
});

test('C04', 'С заголовками → сначала разбирается оболочка JSON', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestHeaders: '{"Content-Type": "application/json"}',
  })]);
  const code = gen(p, 'C04');
  ok(code.includes('fields = json.loads(raw)'), 'Разбор оболочки заголовков не найден');
});

test('C05', 'С заголовками → переменные подставляются отдельно для каждого поля', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestHeaders: '{"X-User": "{user_id}"}',
  })]);
  const code = gen(p, 'C05');
  ok(code.includes('result[name] = field_text(value)'), 'Отдельная подстановка значения не найдена');
});

test('C06', 'С заголовками → обработка ошибок парсинга (logging.warning)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestHeaders: '{"Authorization": "Bearer token"}',
  })]);
  const code = gen(p, 'C06');
  ok(code.includes('logging.warning'), 'logging.warning не найдено — обработка ошибок заголовков отсутствует');
});

test('C07', 'С заголовками → _headers or None передаётся в запрос', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestHeaders: '{"Accept": "application/json"}',
  })]);
  const code = gen(p, 'C07');
  ok(code.includes('_headers or None'), '_headers or None не найдено в вызове запроса');
});

test('C08', 'Заголовок с переменной {api_key} → подстановка работает', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestHeaders: '{"X-API-Key": "{api_key}"}',
  })]);
  const code = gen(p, 'C08');
  ok(code.includes('_http_request_fields(_headers_raw, _all_vars)'),
    'Подстановка переменной {api_key} в заголовках не найдена');
  ok(code.includes('{api_key}'), 'Плейсхолдер {api_key} отсутствует в сгенерированном коде');
});

test('C09', 'Синтаксис OK с заголовками', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestHeaders: '{"Authorization": "Bearer token", "Content-Type": "application/json"}',
  })]);
  const code = gen(p, 'C09');
  syntax(code, 'C09');
});

test('C10', 'Синтаксис OK без заголовков', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestHeaders: '' })]);
  const code = gen(p, 'C10');
  syntax(code, 'C10');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК D: Тело запроса
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок D: Тело запроса ────────────────────────────────────────');

test('D01', 'POST с телом → _body_raw присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestBody: '{"name": "Alice", "age": 30}',
  })]);
  const code = gen(p, 'D01');
  ok(code.includes('_body_raw'), '_body_raw не найдено для POST с телом');
});

test('D02', 'POST с телом → _json_mod.loads(_body_raw_str) присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestBody: '{"email": "test@example.com"}',
  })]);
  const code = gen(p, 'D02');
  ok(code.includes('_json_mod.loads(_body_raw_str)'),
    '_json_mod.loads(_body_raw_str) не найдено для POST с телом');
});

test('D03', 'POST с телом → подстановка переменных replace_variables_in_text(_body_raw_str, _all_vars, {})', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestBody: '{"user_id": "{user_id}", "name": "{user_name}"}',
  })]);
  const code = gen(p, 'D03');
  ok(code.includes('replace_variables_in_text(_body_raw_str, _all_vars, {})'),
    'replace_variables_in_text(_body_raw_str, _all_vars, {}) не найдено — подстановка переменных в теле отсутствует');
});

test('D04', 'POST с телом → обработка ошибок парсинга тела', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestBody: '{"key": "value"}',
  })]);
  const code = gen(p, 'D04');
  ok(code.includes('logging.warning'), 'logging.warning не найдено — обработка ошибок тела отсутствует');
});

test('D05', 'POST без тела → _body = None присутствует, НЕТ _body_raw_str', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestBody: '',
  })]);
  const code = gen(p, 'D05');
  ok(code.includes('_body = None'), '_body = None не найдено для POST без тела');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 2000);
  ok(!fnBody.includes('_body_raw_str'), '_body_raw_str найдено для POST без тела — не должно быть');
});

test('D06', 'GET с телом → тело игнорируется (НЕТ _body_raw_str)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'GET',
    httpRequestBody: '{"should": "be ignored"}',
  })]);
  const code = gen(p, 'D06');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 2000);
  ok(!fnBody.includes('_body_raw_str'), '_body_raw_str найдено для GET — тело должно игнорироваться');
});

test('D07', 'DELETE с телом → тело игнорируется (НЕТ _body_raw_str)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'DELETE',
    httpRequestBody: '{"id": 42}',
  })]);
  const code = gen(p, 'D07');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 2000);
  ok(!fnBody.includes('_body_raw_str'), '_body_raw_str найдено для DELETE — тело должно игнорироваться');
});

test('D08', 'Тело с переменной {user_id} → replace_variables_in_text(_body_raw_str, _all_vars, {}) работает', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestBody: '{"telegram_id": "{user_id}"}',
  })]);
  const code = gen(p, 'D08');
  ok(code.includes('replace_variables_in_text(_body_raw_str, _all_vars, {})'),
    'replace_variables_in_text(_body_raw_str, _all_vars, {}) не найдено — подстановка переменной {user_id} в теле отсутствует');
});

test('D09', 'json=_body передаётся в запрос', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestBody: '{"data": "test"}',
  })]);
  const code = gen(p, 'D09');
  ok(code.includes('json=_body'), 'json=_body не найдено в вызове запроса');
});

test('D10', 'Синтаксис OK с телом запроса', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestBody: '{"name": "test", "value": 42}',
  })]);
  const code = gen(p, 'D10');
  syntax(code, 'D10');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК E: Сохранение ответа
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок E: Сохранение ответа ───────────────────────────────────');

test('E01', 'set_user_var(user_id, "response", _response_data) присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseVariable: 'response',
  })]);
  const code = gen(p, 'E01');
  ok(code.includes('set_user_var(user_id, "response", _response_data)'),
    'set_user_var(user_id, "response", _response_data) не найдено');
});

test('E02', 'Кастомная переменная my_result → set_user_var(user_id, "my_result", _response_data)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseVariable: 'my_result',
  })]);
  const code = gen(p, 'E02');
  ok(code.includes('set_user_var(user_id, "my_result", _response_data)'),
    'set_user_var с кастомной переменной my_result не найдено');
});

test('E03', 'Без statusVariable → НЕТ set_user_var(user_id, "", _status_code)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestStatusVariable: '',
  })]);
  const code = gen(p, 'E03');
  ok(!code.includes('set_user_var(user_id, "", _status_code)'),
    'set_user_var с пустой statusVariable найдено — не должно быть');
});

test('E04', 'С statusVariable http_status → set_user_var(user_id, "http_status", str(_status_code))', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestStatusVariable: 'http_status',
  })]);
  const code = gen(p, 'E04');
  ok(code.includes('set_user_var(user_id, "http_status", str(_status_code))'),
    'set_user_var(user_id, "http_status", str(_status_code)) не найдено');
});

test('E05', '_response_data = await _resp.json(content_type=None) присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'E05');
  ok(code.includes('_response_data = await _resp.json(content_type=None)'),
    '_response_data = await _resp.json(content_type=None) не найдено');
});

test('E06', 'Fallback на text при ошибке JSON → _resp_text = await _resp.text() присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'E06');
  ok(code.includes('await _resp.text()'),
    'await _resp.text() не найдено — fallback отсутствует');
});

test('E07', '_status_code = _resp.status присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'E07');
  ok(code.includes('_status_code = _resp.status'), '_status_code = _resp.status не найдено');
});

test('E08', 'При ошибке запроса → _response_data = None (дефолт)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'E08');
  ok(code.includes('_response_data = None'), '_response_data = None не найдено — дефолт при ошибке отсутствует');
});

test('E09', 'await callback_query.answer() присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'E09');
  ok(code.includes('await callback_query.answer()'), 'await callback_query.answer() не найдено');
});

test('E09b', 'callback_query.answer() вызывается ДО HTTP-запроса (убирает анимацию сразу)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'E09b');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 3000);
  const answerIdx = fnBody.indexOf('await callback_query.answer()');
  const httpIdx = fnBody.indexOf('_session.');
  ok(answerIdx !== -1, 'await callback_query.answer() не найден в обработчике');
  ok(httpIdx !== -1, '_session. не найден в обработчике');
  ok(answerIdx < httpIdx, 'callback_query.answer() должен вызываться ДО HTTP-запроса (_session.)');
});

test('E10', 'Синтаксис OK при сохранении ответа и статуса', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseVariable: 'api_result',
    httpRequestStatusVariable: 'api_status',
  })]);
  const code = gen(p, 'E10');
  syntax(code, 'E10');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК F: Таймаут
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок F: Таймаут ─────────────────────────────────────────────');

test('F01', 'Дефолтный таймаут 30 → ClientTimeout(total=30) присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestTimeout: 30 })]);
  const code = gen(p, 'F01');
  ok(code.includes('ClientTimeout(total=30)'), 'ClientTimeout(total=30) не найдено');
});

test('F02', 'Кастомный таймаут 10 → ClientTimeout(total=10) присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestTimeout: 10 })]);
  const code = gen(p, 'F02');
  ok(code.includes('ClientTimeout(total=10)'), 'ClientTimeout(total=10) не найдено');
});

test('F03', 'Кастомный таймаут 60 → ClientTimeout(total=60) присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestTimeout: 60 })]);
  const code = gen(p, 'F03');
  ok(code.includes('ClientTimeout(total=60)'), 'ClientTimeout(total=60) не найдено');
});

test('F04', 'aiohttp.ClientTimeout присутствует в коде', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'F04');
  ok(code.includes('ClientTimeout'), 'ClientTimeout не найдено в коде');
});

test('F05', '_aiohttp.ClientTimeout(total= присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'F05');
  ok(code.includes('_aiohttp.ClientTimeout(total='), '_aiohttp.ClientTimeout(total= не найдено');
});

test('F06', 'Таймаут 1 → ClientTimeout(total=1) присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestTimeout: 1 })]);
  const code = gen(p, 'F06');
  ok(code.includes('ClientTimeout(total=1)'), 'ClientTimeout(total=1) не найдено');
});

test('F07', 'Таймаут 300 → ClientTimeout(total=300) присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestTimeout: 300 })]);
  const code = gen(p, 'F07');
  ok(code.includes('ClientTimeout(total=300)'), 'ClientTimeout(total=300) не найдено');
});

test('F08', 'Синтаксис OK с разными таймаутами', () => {
  const timeouts = [1, 5, 10, 30, 60, 120, 300];
  for (const t of timeouts) {
    const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestTimeout: t })]);
    const code = gen(p, `F08_${t}`);
    syntax(code, `F08_${t}`);
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК G: Логирование
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок G: Логирование ─────────────────────────────────────────');

test('G01', 'logging.info( присутствует в обработчике', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'G01');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 2000);
  ok(fnBody.includes('logging.info('), 'logging.info( не найдено в обработчике');
});

test('G02', 'logging.error( присутствует в обработчике', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'G02');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 5000);
  ok(fnBody.includes('logging.error('), 'logging.error( не найдено в обработчике');
});

test('G03', 'logging.warning( присутствует при заголовках', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestHeaders: '{"X-Token": "abc"}',
  })]);
  const code = gen(p, 'G03');
  ok(code.includes('logging.warning'), 'logging.warning не найдено при заголовках');
});

test('G04', '🌐 http_request [http1] присутствует в логе', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'G04');
  ok(code.includes('🌐 http_request [http1]'), '🌐 http_request [http1] не найдено в логе');
});

test('G05', '✅ http_request [http1]: статус= присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'G05');
  ok(code.includes('✅ http_request [http1]: статус='), '✅ http_request [http1]: статус= не найдено');
});

test('G06', '❌ http_request [http1]: ошибка запроса присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'G06');
  ok(code.includes('❌ http_request [http1]: ошибка запроса'), '❌ http_request [http1]: ошибка запроса не найдено');
});

test('G07', 'user_id={user_id} присутствует в логах', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'G07');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 2000);
  ok(fnBody.includes('user_id={user_id}'), 'user_id={user_id} не найдено в логах');
});

test('G08', 'Синтаксис OK при наличии всех логов', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestHeaders: '{"Content-Type": "application/json"}',
    httpRequestBody: '{"test": true}',
  })]);
  const code = gen(p, 'G08');
  syntax(code, 'G08');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК H: Автопереход
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок H: Автопереход ─────────────────────────────────────────');

test('H01', 'Без autoTransitionTo → НЕТ await handle_callback_ в теле обработчика', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { autoTransitionTo: '' })]);
  const code = gen(p, 'H01');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  // Ищем следующую функцию чтобы ограничить тело
  const nextFnIdx = code.indexOf('\nasync def ', fnIdx + 1);
  const fnBody = code.slice(fnIdx, nextFnIdx !== -1 ? nextFnIdx : fnIdx + 3000);
  ok(!fnBody.includes('await handle_callback_'), 'await handle_callback_ найдено без autoTransitionTo');
});

test('H02', 'С autoTransitionTo + узел существует → await handle_callback_next_node(callback_query, state=state)', () => {
  const nextNode = makeMessageNode('next-node', 'Следующий шаг');
  const httpNode = makeHttpRequestNode('http1', { autoTransitionTo: 'next-node' });
  const p = makeCleanProject([makeStartNode(), httpNode, nextNode]);
  const code = gen(p, 'H02');
  ok(code.includes('await handle_callback_next_node(callback_query, state=state)'),
    'await handle_callback_next_node(callback_query, state=state) не найдено');
});

test('H03', 'С autoTransitionTo + узел НЕ существует → logging.warning с "узел автоперехода не найден"', () => {
  const httpNode = makeHttpRequestNode('http1', { autoTransitionTo: 'nonexistent-node' });
  const p = makeCleanProject([makeStartNode(), httpNode]);
  const code = gen(p, 'H03');
  ok(code.includes('узел автоперехода не найден'),
    'Предупреждение "узел автоперехода не найден" не найдено');
});

test('H04', 'autoTransitionTo с дефисами → safe_name применяется (next-node → next_node)', () => {
  const nextNode = makeMessageNode('next-node', 'Следующий');
  const httpNode = makeHttpRequestNode('http1', { autoTransitionTo: 'next-node' });
  const p = makeCleanProject([makeStartNode(), httpNode, nextNode]);
  const code = gen(p, 'H04');
  ok(code.includes('handle_callback_next_node'), 'handle_callback_next_node не найдено — safe_name не применяется');
});

test('H05', 'autoTransitionTo с точками → safe_name применяется', () => {
  const nextNode = makeMessageNode('step.two', 'Шаг 2');
  const httpNode = makeHttpRequestNode('http1', { autoTransitionTo: 'step.two' });
  const p = makeCleanProject([makeStartNode(), httpNode, nextNode]);
  const code = gen(p, 'H05');
  ok(code.includes('handle_callback_step_two'), 'handle_callback_step_two не найдено — safe_name для точек не применяется');
});

test('H06', 'Автопереход к message узлу → синтаксис OK', () => {
  const msgNode = makeMessageNode('msg-next', 'Ответ после запроса');
  const httpNode = makeHttpRequestNode('http1', { autoTransitionTo: 'msg-next' });
  const p = makeCleanProject([makeStartNode(), httpNode, msgNode]);
  const code = gen(p, 'H06');
  syntax(code, 'H06');
});

test('H07', 'Автопереход к condition узлу → синтаксис OK', () => {
  const condNode = makeConditionNode('cond1', 'response', [
    { value: 'ok', targetNodeId: 'msg1' },
    { value: '__else__', targetNodeId: 'msg2' },
  ]);
  const httpNode = makeHttpRequestNode('http1', { autoTransitionTo: 'cond1' });
  const p = makeCleanProject([
    makeStartNode(), httpNode, condNode,
    makeMessageNode('msg1', 'Успех'), makeMessageNode('msg2', 'Ошибка'),
  ]);
  const code = gen(p, 'H07');
  syntax(code, 'H07');
});

test('H08', 'Цепочка: http_request → http_request → message → синтаксис OK', () => {
  const http1 = makeHttpRequestNode('http1', { autoTransitionTo: 'http2' });
  const http2 = makeHttpRequestNode('http2', { autoTransitionTo: 'msg1' });
  const p = makeCleanProject([makeStartNode(), http1, http2, makeMessageNode('msg1', 'Готово')]);
  const code = gen(p, 'H08');
  syntax(code, 'H08');
});

test('H09', 'Несколько http_request узлов с разными autoTransitionTo → синтаксис OK', () => {
  const http1 = makeHttpRequestNode('http1', { autoTransitionTo: 'msg1' });
  const http2 = makeHttpRequestNode('http2', { autoTransitionTo: 'msg2' });
  const http3 = makeHttpRequestNode('http3', { autoTransitionTo: '' });
  const p = makeCleanProject([
    makeStartNode(), http1, http2, http3,
    makeMessageNode('msg1', 'Ответ 1'), makeMessageNode('msg2', 'Ответ 2'),
  ]);
  const code = gen(p, 'H09');
  syntax(code, 'H09');
});

test('H10', 'Синтаксис OK при автопереходе', () => {
  const nextNode = makeMessageNode('result', 'Результат запроса');
  const httpNode = makeHttpRequestNode('http1', { autoTransitionTo: 'result' });
  const p = makeCleanProject([makeStartNode(), httpNode, nextNode]);
  const code = gen(p, 'H10');
  syntax(code, 'H10');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК I: Интеграция с полным проектом
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок I: Интеграция с полным проектом ────────────────────────');

test('I01', 'command_trigger → http_request → синтаксис OK', () => {
  const httpNode = makeHttpRequestNode('http1');
  const cmd = makeCommandTriggerNode('cmd1', '/fetch', 'http1');
  const p = makeCleanProject([cmd, httpNode]);
  syntax(gen(p, 'I01'), 'I01');
});

test('I02', 'command_trigger → http_request → message → синтаксис OK', () => {
  const httpNode = makeHttpRequestNode('http1', { autoTransitionTo: 'msg1' });
  const cmd = makeCommandTriggerNode('cmd1', '/fetch', 'http1');
  const p = makeCleanProject([cmd, httpNode, makeMessageNode('msg1', 'Данные получены')]);
  syntax(gen(p, 'I02'), 'I02');
});

test('I03', 'start → http_request → condition → message → синтаксис OK', () => {
  const httpNode = makeHttpRequestNode('http1', { autoTransitionTo: 'cond1' });
  const condNode = makeConditionNode('cond1', 'response', [
    { value: 'success', targetNodeId: 'msg_ok' },
    { value: '__else__', targetNodeId: 'msg_err' },
  ]);
  const p = makeCleanProject([
    makeStartNode(), httpNode, condNode,
    makeMessageNode('msg_ok', '✅ Успех'), makeMessageNode('msg_err', '❌ Ошибка'),
  ]);
  syntax(gen(p, 'I03'), 'I03');
});

test('I04', 'http_request с DB включён → синтаксис OK', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')], true);
  syntax(genDB(p, 'I04'), 'I04');
});

test('I05', 'http_request с DB выключен → синтаксис OK', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')], false);
  syntax(gen(p, 'I05'), 'I05');
});

test('I06', '3 http_request узла в одном проекте → синтаксис OK', () => {
  const p = makeCleanProject([
    makeStartNode(),
    makeHttpRequestNode('http1', { httpRequestResponseVariable: 'res1' }),
    makeHttpRequestNode('http2', { httpRequestResponseVariable: 'res2', httpRequestMethod: 'POST', httpRequestBody: '{"x":1}' }),
    makeHttpRequestNode('http3', { httpRequestResponseVariable: 'res3', httpRequestMethod: 'PUT', httpRequestBody: '{"y":2}' }),
  ]);
  syntax(gen(p, 'I06'), 'I06');
});

test('I07', 'http_request + inline кнопки → синтаксис OK', () => {
  const start = makeStartNode();
  start.data = {
    ...start.data,
    keyboardType: 'inline',
    buttons: [{ id: 'b1', text: 'Запрос', action: 'goto', target: 'http1' }],
  } as any;
  const p = makeCleanProject([start, makeHttpRequestNode('http1')]);
  syntax(gen(p, 'I07'), 'I07');
});

test('I08', 'http_request + adminOnly → синтаксис OK', () => {
  const cmd = makeCommandTriggerNode('cmd1', '/admin_fetch', 'http1');
  cmd.data = { ...cmd.data, adminOnly: true } as any;
  const p = makeCleanProject([cmd, makeHttpRequestNode('http1')]);
  syntax(gen(p, 'I08'), 'I08');
});

test('I09', 'http_request + requiresAuth → синтаксис OK', () => {
  const cmd = makeCommandTriggerNode('cmd1', '/user_fetch', 'http1');
  cmd.data = { ...cmd.data, requiresAuth: true } as any;
  const p = makeCleanProject([cmd, makeHttpRequestNode('http1')]);
  syntax(gen(p, 'I09'), 'I09');
});

test('I10', 'http_request с POST + заголовками + телом → синтаксис OK', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestHeaders: '{"Authorization": "Bearer {token}", "Content-Type": "application/json"}',
    httpRequestBody: '{"user": "{user_id}", "action": "register"}',
  })]);
  syntax(gen(p, 'I10'), 'I10');
});

test('I11', 'http_request с переменными в URL → синтаксис OK', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestUrl: 'https://api.example.com/users/{user_id}/profile?lang={lang}',
  })]);
  syntax(gen(p, 'I11'), 'I11');
});

test('I12', 'Мегатест: все типы узлов + http_request → синтаксис OK', () => {
  const start = makeStartNode();
  start.data = {
    ...start.data,
    keyboardType: 'inline',
    buttons: [{ id: 'b1', text: 'Запрос', action: 'goto', target: 'http1' }],
  } as any;
  const httpNode = makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestHeaders: '{"X-Token": "{api_token}"}',
    httpRequestBody: '{"id": "{user_id}"}',
    httpRequestResponseVariable: 'api_data',
    httpRequestStatusVariable: 'api_status',
    autoTransitionTo: 'cond1',
  });
  const condNode = makeConditionNode('cond1', 'api_status', [
    { value: '200', targetNodeId: 'msg_ok' },
    { value: '__else__', targetNodeId: 'msg_err' },
  ]);
  const cmd = makeCommandTriggerNode('cmd1', '/help', 'msg_help');
  const p = makeCleanProject([
    start, httpNode, condNode,
    makeMessageNode('msg_ok', '✅ Данные получены'),
    makeMessageNode('msg_err', '❌ Ошибка API'),
    cmd, makeMessageNode('msg_help', 'Справка'),
  ], true);
  syntax(genDB(p, 'I12'), 'I12');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК J: Граничные случаи
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок J: Граничные случаи ────────────────────────────────────');

test('J01', 'Пустой URL → генерация не падает, синтаксис OK', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', { httpRequestUrl: '' })]);
  const code = gen(p, 'J01');
  ok(typeof code === 'string' && code.length > 0, 'Генерация вернула пустой результат');
  syntax(code, 'J01');
});

test('J02', 'URL только из переменной {api_url} → синтаксис OK', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestUrl: '{api_url}',
  })]);
  syntax(gen(p, 'J02'), 'J02');
});

test('J03', 'Очень длинный URL → синтаксис OK', () => {
  const longUrl = 'https://api.example.com/' + 'path/'.repeat(50) + '?param=' + 'x'.repeat(200);
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestUrl: longUrl,
  })]);
  syntax(gen(p, 'J03'), 'J03');
});

test('J04', 'URL с Unicode → синтаксис OK', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestUrl: 'https://api.example.com/данные/пользователь?имя=тест',
  })]);
  syntax(gen(p, 'J04'), 'J04');
});

test('J05', 'Пустые заголовки {} → синтаксис OK', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestHeaders: '{}',
  })]);
  syntax(gen(p, 'J05'), 'J05');
});

test('J06', 'Невалидный JSON в заголовках → обработка ошибок есть', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestHeaders: '{invalid json here',
  })]);
  const code = gen(p, 'J06');
  ok(code.includes('logging.warning'), 'logging.warning не найдено — обработка невалидного JSON в заголовках отсутствует');
  syntax(code, 'J06');
});

test('J07', 'Невалидный JSON в теле → обработка ошибок есть', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestBody: '{invalid json body',
  })]);
  const code = gen(p, 'J07');
  ok(code.includes('logging.warning'), 'logging.warning не найдено — обработка невалидного JSON в теле отсутствует');
  syntax(code, 'J07');
});

test('J08', 'nodeId с дефисами → safeName корректный, синтаксис OK', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http-request-node-1')]);
  const code = gen(p, 'J08');
  ok(code.includes('async def handle_callback_http_request_node_1('),
    'handle_callback_http_request_node_1 не найдено — safe_name для дефисов не работает');
  syntax(code, 'J08');
});

test('J09', 'nodeId с цифрами в начале → синтаксис OK', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('1http_node')]);
  const code = gen(p, 'J09');
  ok(typeof code === 'string' && code.length > 0, 'Генерация вернула пустой результат');
  syntax(code, 'J09');
});

test('J10', 'Финальный мегатест: POST + заголовки + тело + переменные + статус + автопереход + DB → синтаксис OK', () => {
  const httpNode = makeHttpRequestNode('mega-http-node', {
    httpRequestUrl: 'https://api.example.com/v2/users/{user_id}/orders',
    httpRequestMethod: 'POST',
    httpRequestHeaders: '{"Authorization": "Bearer {auth_token}", "X-Request-ID": "{request_id}", "Content-Type": "application/json"}',
    httpRequestBody: '{"user_id": "{user_id}", "product": "{selected_product}", "quantity": "{qty}", "currency": "RUB"}',
    httpRequestTimeout: 45,
    httpRequestResponseVariable: 'order_result',
    httpRequestStatusVariable: 'order_status',
    autoTransitionTo: 'check-order',
  });
  const checkNode = makeConditionNode('check-order', 'order_status', [
    { value: '201', targetNodeId: 'msg_created' },
    { value: '400', targetNodeId: 'msg_bad_request' },
    { value: '__else__', targetNodeId: 'msg_error' },
  ]);
  const cmd = makeCommandTriggerNode('cmd_order', '/order', 'mega-http-node');
  const p = makeCleanProject([
    makeStartNode(),
    cmd,
    httpNode,
    checkNode,
    makeMessageNode('msg_created', '✅ Заказ создан! ID: {order_result}'),
    makeMessageNode('msg_bad_request', '⚠️ Неверные данные заказа'),
    makeMessageNode('msg_error', '❌ Ошибка сервера. Попробуйте позже'),
  ], true);
  const code = genDB(p, 'J10');
  // Проверяем ключевые элементы
  ok(code.includes('mega_http_node'), 'safe_name для mega-http-node не применён');
  ok(code.includes('ClientTimeout(total=45)'), 'ClientTimeout(total=45) не найдено');
  ok(code.includes('set_user_var(user_id, "order_result", _response_data)'),
    'set_user_var для order_result не найдено');
  ok(code.includes('set_user_var(user_id, "order_status", str(_status_code))'),
    'set_user_var для order_status не найдено');
  ok(code.includes('_headers_raw'), '_headers_raw не найдено');
  ok(code.includes('_body_raw'), '_body_raw не найдено');
  ok(code.includes('await handle_callback_check_order(callback_query, state=state)'),
    'await handle_callback_check_order не найдено');
  syntax(code, 'J10');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК K: Регрессия — отсутствие дублей обработчиков
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок K: Регрессия — отсутствие дублей обработчиков ──────────');

test('K01', 'handle_callback_http1 определён ровно 1 раз', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'K01');
  const count = (code.match(/async def handle_callback_http1\(/g) || []).length;
  ok(count === 1, `handle_callback_http1 определён ${count} раз(а), ожидается 1 — дубль обработчика!`);
});

test('K02', '@dp.callback_query для http1 регистрируется ровно 1 раз', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'K02');
  const count = (code.match(/@dp\.callback_query\(lambda c: c\.data == "http1"\)/g) || []).length;
  ok(count === 1, `@dp.callback_query для http1 зарегистрирован ${count} раз(а), ожидается 1`);
});

test('K03', '3 http_request узла — каждый обработчик определён ровно 1 раз', () => {
  const p = makeCleanProject([
    makeStartNode(),
    makeHttpRequestNode('req1', { httpRequestResponseVariable: 'r1' }),
    makeHttpRequestNode('req2', { httpRequestResponseVariable: 'r2' }),
    makeHttpRequestNode('req3', { httpRequestResponseVariable: 'r3' }),
  ]);
  const code = gen(p, 'K03');
  for (const id of ['req1', 'req2', 'req3']) {
    const safeName = id.replace(/[^a-zA-Z0-9_]/g, '_');
    const count = (code.match(new RegExp(`async def handle_callback_${safeName}\\(`, 'g')) || []).length;
    ok(count === 1, `handle_callback_${safeName} определён ${count} раз(а), ожидается 1`);
  }
});

test('K04', 'http_request с autoTransitionTo — обработчик цели не дублируется', () => {
  const msgNode = makeMessageNode('result', 'Готово');
  const httpNode = makeHttpRequestNode('http1', { autoTransitionTo: 'result' });
  const p = makeCleanProject([makeStartNode(), httpNode, msgNode]);
  const code = gen(p, 'K04');
  const count = (code.match(/async def handle_callback_result\(/g) || []).length;
  ok(count === 1, `handle_callback_result определён ${count} раз(а), ожидается 1`);
});

test('K05', 'http_request с дефисами в nodeId — обработчик определён ровно 1 раз', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http-request-node')]);
  const code = gen(p, 'K05');
  const count = (code.match(/async def handle_callback_http_request_node\(/g) || []).length;
  ok(count === 1, `handle_callback_http_request_node определён ${count} раз(а), ожидается 1`);
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК L: Dot-notation переменные
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок L: Dot-notation переменные ─────────────────────────────');

test('L01', 'URL с dot-notation {validate_response.result.user_id} → replace_variables_in_text вызывается для URL', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestUrl: 'https://api.example.com/users/{validate_response.result.user_id}/profile',
  })]);
  const code = gen(p, 'L01');
  ok(code.includes('replace_variables_in_text(_url, _all_vars, {})'),
    'replace_variables_in_text(_url, _all_vars, {}) не найдено — подстановка dot-notation в URL отсутствует');
});

test('L02', 'Тело с dot-notation {validate_response.result.first_name} → replace_variables_in_text вызывается для тела', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestBody: '{"name": "{validate_response.result.first_name}", "id": "{auth.user.id}"}',
  })]);
  const code = gen(p, 'L02');
  ok(code.includes('replace_variables_in_text(_body_raw_str, _all_vars, {})'),
    'replace_variables_in_text(_body_raw_str, _all_vars, {}) не найдено — подстановка dot-notation в теле отсутствует');
});

test('L03', 'Синтаксис Python OK для узла с dot-notation в URL', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestUrl: 'https://api.example.com/v1/{auth.token}/data/{user.profile.id}',
    httpRequestMethod: 'GET',
  })]);
  syntax(gen(p, 'L03'), 'L03');
});

test('L04', 'Синтаксис Python OK для узла с dot-notation в теле', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestMethod: 'POST',
    httpRequestBody: '{"user": "{auth.result.user_id}", "token": "{login.response.access_token}"}',
  })]);
  syntax(gen(p, 'L04'), 'L04');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК M: Автосохранение скалярных полей ответа
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок M: Автосохранение скалярных полей ответа ───────────────');

test('M01', 'Ответ-словарь → генерируется цикл for _fk, _fv in _response_data.items()', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseVariable: 'project_detail',
  })]);
  const code = gen(p, 'M01');
  ok(
    code.includes('for _fk, _fv in _response_data.items()'),
    'for _fk, _fv in _response_data.items() не найдено — автосохранение полей отсутствует',
  );
});

test('M02', 'Синтаксис Python OK для узла с автосохранением полей', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseVariable: 'project_detail',
    httpRequestUrl: 'http://localhost:5000/api/bot/projects/{callback_data}?telegram_id={user_id}',
  })]);
  syntax(gen(p, 'M02'), 'M02');
});

test('M03', 'Автосохранение использует isinstance(_response_data, dict)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'M03');
  ok(
    code.includes('isinstance(_response_data, dict)'),
    'isinstance(_response_data, dict) не найдено — проверка типа ответа отсутствует',
  );
});

test('M04', 'Автосохранение вызывает set_user_var с ключом responseVariable + "." + _fk', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseVariable: 'project_detail',
  })]);
  const code = gen(p, 'M04');
  ok(
    code.includes('"project_detail." + _fk'),
    '"project_detail." + _fk не найдено — автосохранение не использует имя переменной ответа',
  );
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК N: Пагинация
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок N: Пагинация ───────────────────────────────────────────────────────');

test('N01', 'Интерактивная пагинация: nextOffset вычисляется в коде', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('fetch_users', {
    httpRequestResponseVariable: 'users_data',
    httpRequestEnablePagination: true,
    httpRequestPaginationMode: 'interactive',
    httpRequestPaginationOffsetVar: 'users_offset',
    httpRequestPaginationTotalField: 'count',
    httpRequestPaginationItemsField: 'items',
    httpRequestPaginationLimit: 10,
  })]);
  const code = gen(p, 'N01');
  ok(code.includes('nextOffset'), 'nextOffset не найден в коде');
  ok(code.includes('prevOffset'), 'prevOffset не найден в коде');
});

test('N02', 'Интерактивная пагинация: читает offset из переменной users_offset', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('fetch_users', {
    httpRequestResponseVariable: 'users_data',
    httpRequestEnablePagination: true,
    httpRequestPaginationMode: 'interactive',
    httpRequestPaginationOffsetVar: 'users_offset',
    httpRequestPaginationLimit: 10,
  })]);
  const code = gen(p, 'N02');
  ok(code.includes('"users_offset"'), '"users_offset" не найден в коде');
});

test('N03', 'Интерактивная пагинация: сохраняет currentPage и totalPages', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('fetch_users', {
    httpRequestResponseVariable: 'users_data',
    httpRequestEnablePagination: true,
    httpRequestPaginationMode: 'interactive',
    httpRequestPaginationLimit: 10,
  })]);
  const code = gen(p, 'N03');
  ok(code.includes('currentPage'), 'currentPage не найден');
  ok(code.includes('totalPages'), 'totalPages не найден');
});

test('N04', 'fetch_all: генерирует цикл сбора всех страниц', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('fetch_all', {
    httpRequestResponseVariable: 'all_data',
    httpRequestEnablePagination: true,
    httpRequestPaginationMode: 'fetch_all',
    httpRequestPaginationTotalField: 'total',
    httpRequestPaginationItemsField: 'items',
    httpRequestPaginationLimit: 50,
    httpRequestPaginationMaxPages: 5,
  })]);
  const code = gen(p, 'N04');
  ok(code.includes('_all_items'), '_all_items не найден');
  ok(code.includes('_fa_offset'), '_fa_offset не найден');
});

test('N05', 'fetch_all: ограничивает количество страниц через paginationMaxPages', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('fetch_all', {
    httpRequestResponseVariable: 'all_data',
    httpRequestEnablePagination: true,
    httpRequestPaginationMode: 'fetch_all',
    httpRequestPaginationMaxPages: 7,
    httpRequestPaginationLimit: 20,
  })]);
  const code = gen(p, 'N05');
  ok(code.includes('_fa_max_pages'), '_fa_max_pages не найден');
  ok(code.includes('7'), 'значение maxPages=7 не найдено');
});

test('N06', 'Без пагинации: код пагинации не генерируется', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestEnablePagination: false,
  })]);
  const code = gen(p, 'N06');
  ok(!code.includes('_pag_total'), '_pag_total найден — пагинация не должна генерироваться');
  ok(!code.includes('_all_items'), '_all_items найден — пагинация не должна генерироваться');
});

test('N07', 'Синтаксис Python OK для интерактивной пагинации', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('fetch_users', {
    httpRequestResponseVariable: 'users_data',
    httpRequestEnablePagination: true,
    httpRequestPaginationMode: 'interactive',
    httpRequestPaginationOffsetVar: 'users_offset',
    httpRequestPaginationTotalField: 'count',
    httpRequestPaginationLimit: 10,
  })]);
  const code = gen(p, 'N07');
  syntax(code, 'N07');
});

test('N08', 'Синтаксис Python OK для fetch_all', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('fetch_all', {
    httpRequestResponseVariable: 'all_data',
    httpRequestEnablePagination: true,
    httpRequestPaginationMode: 'fetch_all',
    httpRequestPaginationTotalField: 'total',
    httpRequestPaginationItemsField: 'items',
    httpRequestPaginationLimit: 50,
    httpRequestPaginationMaxPages: 10,
  })]);
  const code = gen(p, 'N08');
  syntax(code, 'N08');
});

test('N09', 'Интерактивная пагинация: инициализирует offset в "0" при первом входе', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('fetch_users', {
    httpRequestResponseVariable: 'users_data',
    httpRequestEnablePagination: true,
    httpRequestPaginationMode: 'interactive',
    httpRequestPaginationOffsetVar: 'users_offset',
    httpRequestPaginationLimit: 10,
  })]);
  const code = gen(p, 'N09');
  ok(code.includes('"users_offset"'), '"users_offset" не найден в коде инициализации');
  // Инициализация должна быть ДО подстановки переменных в URL
  const initIdx = code.indexOf('_all_vars.get("users_offset"');
  const urlIdx = code.indexOf('replace_variables_in_text(_url');
  ok(initIdx !== -1, '_all_vars.get("users_offset"...) не найден');
  ok(initIdx < urlIdx, 'Инициализация offset должна быть ДО replace_variables_in_text(_url)');
  syntax(code, 'N09');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК O: Извлечение по JSON-пути (responseJsonPath)
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок O: Извлечение по JSON-пути (responseJsonPath) ─────────');

test('O01', 'С responseJsonPath → код извлечения генерируется', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseJsonPath: 'exchange.2.to.55',
    httpRequestResponseExtractTo: 'current_rate',
  })]);
  const code = gen(p, 'O01');
  ok(code.includes('_json_path_raw'), '_json_path_raw не найден — код извлечения не генерируется');
  ok(code.includes('_extracted'), '_extracted не найден — код извлечения не генерируется');
});

test('O02', 'С responseJsonPath → set_user_var с responseExtractTo генерируется', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseJsonPath: 'data.items.0.value',
    httpRequestResponseExtractTo: 'first_value',
  })]);
  const code = gen(p, 'O02');
  ok(code.includes('set_user_var(user_id, "first_value"'),
    'set_user_var(user_id, "first_value" не найден');
});

test('O03', 'Без responseJsonPath → код извлечения НЕ генерируется', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseJsonPath: '',
    httpRequestResponseExtractTo: '',
  })]);
  const code = gen(p, 'O03');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 3000);
  ok(!fnBody.includes('_json_path_raw'), '_json_path_raw найден — не должен генерироваться без responseJsonPath');
});

test('O04', 'responseJsonPath содержит переменные → replace_variables_in_text вызывается', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseJsonPath: 'exchange.{from_id}.to.{to_id}',
    httpRequestResponseExtractTo: 'rate',
  })]);
  const code = gen(p, 'O04');
  ok(code.includes('replace_variables_in_text(_json_path_raw'),
    'replace_variables_in_text для json_path не найден');
});

test('O05', 'responseJsonPath → обработка ошибок (try/except)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseJsonPath: 'deep.nested.path',
    httpRequestResponseExtractTo: 'result',
  })]);
  const code = gen(p, 'O05');
  const fnIdx = code.indexOf('_json_path_raw');
  ok(fnIdx !== -1, '_json_path_raw не найден');
  const extractBlock = code.slice(fnIdx - 400, fnIdx + 2500);
  ok(extractBlock.includes('try') && extractBlock.includes('except'),
    'try/except не найден вокруг кода извлечения');
});

test('O06', 'responseJsonPath → логирование результата (logging.info с 📎)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseJsonPath: 'exchange.2.to.55',
    httpRequestResponseExtractTo: 'current_rate',
  })]);
  const code = gen(p, 'O06');
  ok(code.includes('📎 http_request'), '📎 http_request не найден в логе извлечения');
});

test('O07', 'Синтаксис Python OK с responseJsonPath', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseJsonPath: 'exchange.2.to.55.xr',
    httpRequestResponseExtractTo: 'current_rate',
  })]);
  const code = gen(p, 'O07');
  syntax(code, 'O07');
});

test('O08', 'Синтаксис Python OK с responseJsonPath + автопереход', () => {
  const p = makeCleanProject([
    makeStartNode(),
    makeHttpRequestNode('http1', {
      httpRequestResponseJsonPath: 'data.result',
      httpRequestResponseExtractTo: 'api_result',
      autoTransitionTo: 'msg1',
    }),
    makeMessageNode('msg1', 'Результат: {api_result}'),
  ]);
  const code = gen(p, 'O08');
  syntax(code, 'O08');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК P: XML формат ответа
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок P: XML формат ответа ───────────────────────────────────');

test('P01', 'responseFormat=xml → import xml.etree.ElementTree присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseFormat: 'xml',
  })]);
  const code = gen(p, 'P01');
  ok(code.includes('import xml.etree.ElementTree as _ET'),
    'import xml.etree.ElementTree as _ET не найдено для responseFormat=xml');
});

test('P02', 'responseFormat=xml → _xml_text = await _resp.text() присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseFormat: 'xml',
  })]);
  const code = gen(p, 'P02');
  ok(code.includes('_xml_text = await _resp.text()'),
    '_xml_text = await _resp.text() не найдено для responseFormat=xml');
});

test('P03', 'responseFormat=xml → _ET.fromstring(_xml_text) присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseFormat: 'xml',
  })]);
  const code = gen(p, 'P03');
  ok(code.includes('_ET.fromstring(_xml_text)'),
    '_ET.fromstring(_xml_text) не найдено для responseFormat=xml');
});

test('P04', 'responseFormat=xml → _xml_to_dict функция определена', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseFormat: 'xml',
  })]);
  const code = gen(p, 'P04');
  ok(code.includes('def _xml_to_dict(el)'),
    'def _xml_to_dict(el) не найдено для responseFormat=xml');
});

test('P05', 'responseFormat=xml → _response_data = _xml_to_dict(_xml_root) присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseFormat: 'xml',
  })]);
  const code = gen(p, 'P05');
  ok(code.includes('_response_data = _xml_to_dict(_xml_root)'),
    '_response_data = _xml_to_dict(_xml_root) не найдено для responseFormat=xml');
});

test('P06', 'responseFormat=xml → обработка ошибок парсинга XML (logging.warning)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseFormat: 'xml',
  })]);
  const code = gen(p, 'P06');
  ok(code.includes('ошибка парсинга XML'),
    'Сообщение об ошибке парсинга XML не найдено');
});

test('P07', 'responseFormat=xml → НЕТ _resp.json (не пытается парсить как JSON)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseFormat: 'xml',
  })]);
  const code = gen(p, 'P07');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  ok(fnIdx !== -1, 'handle_callback_http1 не найден');
  const fnBody = code.slice(fnIdx, fnIdx + 4000);
  ok(!fnBody.includes('_resp.json'), '_resp.json найдено для responseFormat=xml — не должно быть');
});

test('P08', 'responseFormat=xml + responseJsonPath → извлечение работает', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestUrl: 'https://cryptobar.cc/request-exportnewxml.xml',
    httpRequestResponseFormat: 'xml',
    httpRequestResponseJsonPath: 'item.0.in',
    httpRequestResponseExtractTo: 'rate_value',
  })]);
  const code = gen(p, 'P08');
  ok(code.includes('_json_path_raw'), '_json_path_raw не найдено — извлечение по пути не генерируется для XML');
  ok(code.includes('set_user_var(user_id, "rate_value"'),
    'set_user_var для rate_value не найдено');
});

test('P09', 'Синтаксис Python OK для responseFormat=xml', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestUrl: 'https://cryptobar.cc/request-exportnewxml.xml',
    httpRequestResponseFormat: 'xml',
    httpRequestResponseVariable: 'xml_data',
  })]);
  const code = gen(p, 'P09');
  syntax(code, 'P09');
});

test('P10', 'Синтаксис Python OK для responseFormat=xml + jsonPath + автопереход', () => {
  const p = makeCleanProject([
    makeStartNode(),
    makeHttpRequestNode('http1', {
      httpRequestUrl: 'https://cryptobar.cc/request-exportnewxml.xml',
      httpRequestResponseFormat: 'xml',
      httpRequestResponseJsonPath: 'item.0.in',
      httpRequestResponseExtractTo: 'rate',
      autoTransitionTo: 'msg1',
    }),
    makeMessageNode('msg1', 'Курс: {rate}'),
  ]);
  const code = gen(p, 'P10');
  syntax(code, 'P10');
});

test('P11', 'autodetect → XML fallback: _xml_to_dict_auto определена', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseFormat: 'autodetect',
  })]);
  const code = gen(p, 'P11');
  ok(code.includes('def _xml_to_dict_auto(el)'),
    'def _xml_to_dict_auto(el) не найдено — autodetect не пробует XML');
});

test('P12', 'autodetect → проверка Content-Type на xml', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestResponseFormat: 'autodetect',
  })]);
  const code = gen(p, 'P12');
  ok(code.includes("'xml' in _ct") || code.includes('"xml" in _ct'),
    'Проверка Content-Type на xml не найдена в autodetect');
});

// ═══════════════════════════════════════════════════════════════════════════════
// БЛОК Q: Batch mode (параллельные запросы по массиву)
// ═══════════════════════════════════════════════════════════════════════════════

console.log('\n── Блок Q: Batch mode ──────────────────────────────────────────');

test('Q01', 'enableBatch → BATCH MODE комментарий присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestBatchEnabled: true,
    httpRequestBatchSource: 'table.exchangers',
    httpRequestBatchItemVar: 'exchanger',
    httpRequestBatchResultVariable: 'results',
    httpRequestBatchResultFields: [{ key: 'name', value: '{exchanger.name}' }],
  })]);
  const code = gen(p, 'Q01');
  ok(code.includes('BATCH MODE'), 'BATCH MODE комментарий не найден');
});

test('Q02', 'enableBatch → asyncio.gather присутствует', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestBatchEnabled: true,
    httpRequestBatchSource: 'table.exchangers',
    httpRequestBatchItemVar: 'exchanger',
    httpRequestBatchResultVariable: 'results',
    httpRequestBatchResultFields: [{ key: 'rate', value: '__extracted__' }],
    httpRequestResponseJsonPath: 'exchange.{exchanger.from_id}.to.5',
  })]);
  const code = gen(p, 'Q02');
  ok(code.includes('asyncio.gather'), 'asyncio.gather не найден в batch mode');
});

test('Q03', 'enableBatch → _batch_items из batchSource', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestBatchEnabled: true,
    httpRequestBatchSource: 'table.exchangers',
    httpRequestBatchItemVar: 'item',
    httpRequestBatchResultVariable: 'res',
    httpRequestBatchResultFields: [],
  })]);
  const code = gen(p, 'Q03');
  ok(code.includes('table.exchangers'), 'table.exchangers не найден в batch mode');
});

test('Q04', 'enableBatch → set_user_var с batchResultVariable', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestBatchEnabled: true,
    httpRequestBatchSource: 'table.items',
    httpRequestBatchItemVar: 'item',
    httpRequestBatchResultVariable: 'compare_results',
    httpRequestBatchResultFields: [{ key: 'val', value: '__extracted__' }],
  })]);
  const code = gen(p, 'Q04');
  ok(code.includes('"compare_results"'), 'compare_results не найден в set_user_var');
});

test('Q05', 'enableBatch → batchResultFields с __extracted__', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestBatchEnabled: true,
    httpRequestBatchSource: 'table.exchangers',
    httpRequestBatchItemVar: 'exchanger',
    httpRequestBatchResultVariable: 'results',
    httpRequestBatchResultFields: [
      { key: 'name', value: '{exchanger.name}' },
      { key: 'rate', value: '__extracted__' },
    ],
    httpRequestResponseJsonPath: 'price',
  })]);
  const code = gen(p, 'Q05');
  ok(code.includes('_b_extracted'), '_b_extracted не найден — извлечение по json_path отсутствует');
  ok(code.includes('"name"'), 'поле "name" не найдено в результатах');
  ok(code.includes('"rate"'), 'поле "rate" не найдено в результатах');
});

test('Q06', 'enableBatch → _local_vars содержит batchItemVar поля', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestBatchEnabled: true,
    httpRequestBatchSource: 'table.exchangers',
    httpRequestBatchItemVar: 'exchanger',
    httpRequestBatchResultVariable: 'results',
    httpRequestBatchResultFields: [],
  })]);
  const code = gen(p, 'Q06');
  ok(code.includes('exchanger.'), 'exchanger. не найден в _local_vars');
});

test('Q07', 'enableBatch → _batch_items присутствует в обработчике', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestBatchEnabled: true,
    httpRequestBatchSource: 'table.items',
    httpRequestBatchItemVar: 'item',
    httpRequestBatchResultVariable: 'res',
    httpRequestBatchResultFields: [],
  })]);
  const code = gen(p, 'Q07');
  const fnIdx = code.indexOf('async def handle_callback_http1(');
  const fnBody = code.slice(fnIdx, fnIdx + 2000);
  ok(fnBody.includes('_batch_items'), '_batch_items не найден — batch mode не активирован');
});

test('Q08', 'enableBatch → return после batch (не выполняет обычный код)', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestBatchEnabled: true,
    httpRequestBatchSource: 'table.items',
    httpRequestBatchItemVar: 'item',
    httpRequestBatchResultVariable: 'res',
    httpRequestBatchResultFields: [],
  })]);
  const code = gen(p, 'Q08');
  ok(code.includes('return'), 'return не найден после batch блока');
});

test('Q09', 'enableBatch → Синтаксис Python OK', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestUrl: 'https://api.example.com/{exchanger.path}',
    httpRequestBatchEnabled: true,
    httpRequestBatchSource: 'table.exchangers',
    httpRequestBatchItemVar: 'exchanger',
    httpRequestBatchResultVariable: 'compare_results',
    httpRequestBatchResultFields: [
      { key: 'name', value: '{exchanger.name}' },
      { key: 'url', value: '{exchanger.ref_url}' },
      { key: 'rate', value: '__extracted__' },
    ],
    httpRequestResponseJsonPath: 'exchange.{exchanger.from_id}.to.5',
    httpRequestIgnoreHttpErrors: true,
    httpRequestIgnoreSsl: true,
  })]);
  const code = gen(p, 'Q09');
  syntax(code, 'Q09');
});

test('Q10', 'enableBatch + autoTransitionTo → переход после batch', () => {
  const msgNode = makeMessageNode('msg-result', 'Результат');
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestBatchEnabled: true,
    httpRequestBatchSource: 'table.items',
    httpRequestBatchItemVar: 'item',
    httpRequestBatchResultVariable: 'res',
    httpRequestBatchResultFields: [{ key: 'val', value: '__extracted__' }],
    autoTransitionTo: 'msg-result',
  }), msgNode]);
  const code = gen(p, 'Q10');
  ok(code.includes('handle_callback_msg_result'), 'автопереход к msg-result не найден после batch');
  syntax(code, 'Q10');
});

// ─── R. Env бота и Auth Bearer с {VAR} ───────────────────────────────────────

test('R01', 'merge os.environ в _all_vars перед подстановкой', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1')]);
  const code = gen(p, 'R01');
  ok(code.includes('_os_http_env.environ'), 'os.environ merge не найден');
  ok(code.includes('_env_base.update(_all_vars)'), 'user_data/FSM поверх env не найден');
  const envIdx = code.indexOf('_os_http_env.environ');
  const urlIdx = code.indexOf('replace_variables_in_text(_url, _all_vars, {})');
  ok(envIdx >= 0 && urlIdx > envIdx, 'merge env должен быть ДО подстановки URL');
});

test('R02', 'Bearer auth с {MANAGED_BOT_SECRET} → runtime replace, не вшитый литерал', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestAuthType: 'bearer',
    httpRequestAuthBearerToken: '{MANAGED_BOT_SECRET}',
  })]);
  const code = gen(p, 'R02');
  ok(code.includes('replace_variables_in_text("""{MANAGED_BOT_SECRET}""", _all_vars, {})'),
    'runtime replace для Bearer token не найден');
  ok(code.includes("_headers['Authorization'] = f'Bearer {_auth_bearer}'"),
    'Authorization из _auth_bearer не найден');
  ok(!code.includes("_headers['Authorization'] = 'Bearer {MANAGED_BOT_SECRET}'"),
    'Bearer не должен быть вшит литералом без replace');
});

test('R03', 'литеральный Bearer без { → тоже через replace_variables_in_text', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestAuthType: 'bearer',
    httpRequestAuthBearerToken: 'static-token-xyz',
  })]);
  const code = gen(p, 'R03');
  ok(code.includes('replace_variables_in_text("""static-token-xyz""", _all_vars, {})'),
    'replace для литерального Bearer не найден');
  ok(code.includes("_headers['Authorization'] = f'Bearer {_auth_bearer}'"),
    'Authorization из _auth_bearer не найден');
});

test('R04', 'Headers с {ENV_KEY} + merge env', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestHeaders: '{"Authorization": "Bearer {ENV_KEY}"}',
  })]);
  const code = gen(p, 'R04');
  ok(code.includes('_os_http_env.environ'), 'merge env отсутствует');
  ok(code.includes('_http_request_fields(_headers_raw, _all_vars)'),
    'replace headers на объединённом словаре отсутствует');
  ok(code.includes('{ENV_KEY}'), 'плейсхолдер {ENV_KEY} отсутствует');
});

test('R05', 'command_trigger → http_request(bearer from env) → message → синтаксис OK', () => {
  const msgNode = makeMessageNode('msg-ok', 'Готово');
  const httpNode = makeHttpRequestNode('http-auth', {
    httpRequestUrl: 'https://api.example.com/managed',
    httpRequestAuthType: 'bearer',
    httpRequestAuthBearerToken: '{MANAGED_BOT_SECRET}',
    httpRequestResponseVariable: 'managed_resp',
    autoTransitionTo: 'msg-ok',
    enableAutoTransition: true,
  });
  const trigger = makeCommandTriggerNode('cmd-reg', '/register', 'http-auth');
  const p = makeCleanProject([trigger, httpNode, msgNode]);
  const code = gen(p, 'R05');
  ok(code.includes('replace_variables_in_text("""{MANAGED_BOT_SECRET}""", _all_vars, {})'),
    'Bearer from env replace не найден в полном сценарии');
  ok(code.includes('_os_http_env.environ'), 'merge env не найден в полном сценарии');
  syntax(code, 'R05');
});

test('R06', 'Auth Basic user/pass через replace_variables_in_text', () => {
  const p = makeCleanProject([makeStartNode(), makeHttpRequestNode('http1', {
    httpRequestAuthType: 'basic',
    httpRequestAuthBasicUsername: '{API_USER}',
    httpRequestAuthBasicPassword: '{API_PASS}',
  })]);
  const code = gen(p, 'R06');
  ok(code.includes('replace_variables_in_text("""{API_USER}""", _all_vars, {})'),
    'replace Basic username не найден');
  ok(code.includes('replace_variables_in_text("""{API_PASS}""", _all_vars, {})'),
    'replace Basic password не найден');
  syntax(code, 'R06');
});

/** Проверяет значения после интерполяции на границе клиента Python без обращения к сети. */
test('R07', 'Одиночный, пакетный и постраничный запросы сохраняют значения параметров и фрагмент URL', () => {
  const query = [
    { key: '{name}', value: '{phrase}' }, { key: 'flag', value: '{flag}' },
    { key: 'zero', value: 0 }, { key: 'options', value: '{payload}' },
    { key: 'nested', value: '{"title":"{title}"}' }, { key: 'duplicate', value: 'first' },
    { key: 'duplicate', value: 'last' },
  ];
  const headers = { 'X-{name}': '{title}', 'X-Flag': false, 'X-Count': 0, 'X-Options': '{payload}' };
  const request = {
    httpRequestUrl: 'https://example.test/items?base=original#local?state=1',
    httpRequestAuthType: 'query', httpRequestAuthQueryName: 'access', httpRequestAuthQueryValue: 'test%2Fvalue',
    httpRequestQueryParams: JSON.stringify(query), httpRequestHeaders: JSON.stringify(headers),
  };
  const batch = {
    ...request, httpRequestBatchEnabled: true, httpRequestBatchSource: 'rows',
    httpRequestBatchItemVar: 'item', httpRequestBatchResultVariable: 'result',
    httpRequestQueryParams: JSON.stringify([...query, { key: 'batch-flag', value: '{item.flag}' }, { key: 'batch-extra', value: '{item.extra}' }]),
    httpRequestHeaders: JSON.stringify({ ...headers, 'X-Row': '{item.title}' }),
  };
  const legacy = { ...request,
    httpRequestQueryParams: JSON.stringify({ literal: [false, 0], unresolved: '{missing}', fromList: '{rows[0].title}' }),
    httpRequestHeaders: JSON.stringify([{ key: 'X-Flag', value: '{flag}' }, { key: 'X-Empty', value: null }]),
  };
  const references = { ...request, httpRequestQueryParams: '{saved_query}', httpRequestHeaders: '{"X-Flag":{flag}}' };
  const pages = {
    ...request, httpRequestUrl: 'https://example.test/items?tag=a&flag&lim%69t=1&q=a%20b&tag=b&%6Fffset=0#panel?tab=1',
    httpRequestQueryParams: JSON.stringify([{ key: 'filter', value: 'A&B' }, { key: 'offset', value: '0' }]),
    httpRequestEnablePagination: true, httpRequestPaginationMode: 'fetch_all',
    httpRequestPaginationLimit: 1, httpRequestPaginationMaxPages: 3,
  };
  const fragmentOnly = { httpRequestUrl: 'https://example.test/items#panel?x',
    httpRequestAuthType: 'query', httpRequestAuthQueryName: 'access', httpRequestAuthQueryValue: 'test%2Fvalue' };
  const project = makeCleanProject([makeStartNode(), makeHttpRequestNode('wire_single', request), makeHttpRequestNode('wire_batch', batch),
    makeHttpRequestNode('wire_legacy', legacy), makeHttpRequestNode('wire_references', references),
    makeHttpRequestNode('wire_pages', pages), makeHttpRequestNode('wire_fragment', fragmentOnly)]);
  execFileSync('python', ['lib/tests/http-request-fields-runtime.py'], { input: gen(project, 'R07'), stdio: ['pipe', 'pipe', 'pipe'] });
});

/** Проверяет исполнение подготовленного редактором пути, в том числе в контексте элемента пачки. */
test('R08', 'В транспорт попадают фактический путь с двоеточием и значения переменных пути', () => {
  const literal = { httpRequestUrl: 'https://example.test/bot42:TEST_ONLY/sendMessage',
    httpRequestPathTemplate: '/bot{token}/sendMessage', httpRequestPathValues: [{ name: 'token', value: '42:TEST_ONLY' }] };
  const dynamic = { httpRequestUrl: 'https://example.test/items/{sku}?same={sku}',
    httpRequestPathTemplate: '/items/{code}', httpRequestPathValues: [{ name: 'code', value: '{sku}' }] };
  const batch = { ...dynamic, httpRequestUrl: 'https://example.test/items/{item.code}?same={item.code}',
    httpRequestPathValues: [{ name: 'code', value: '{item.code}' }], httpRequestBatchEnabled: true,
    httpRequestBatchSource: 'orders', httpRequestBatchItemVar: 'item', httpRequestBatchResultVariable: 'result' };
  const missing = { ...dynamic, httpRequestUrl: 'https://example.test/items/{missing_http_path_test}',
    httpRequestPathValues: [{ name: 'code', value: '{missing_http_path_test}' }] };
  const stale = { ...dynamic, httpRequestUrl: 'https://example.test/moved/{oldpath}',
    httpRequestPathValues: [{ name: 'code', value: '{oldpath}' }] };
  const legacy = { httpRequestUrl: 'https://example.test/legacy/{oldpath}?same={oldpath}' };
  const adjacent = { httpRequestUrl: 'https://example.test/{oldpath}/v-{oldpath}%20{oldpath}',
    httpRequestPathTemplate: '/{oldpath}/{field}', httpRequestPathValues: [{ name: 'field', value: 'v-{oldpath} {oldpath}' }] };
  const project = makeCleanProject([makeStartNode(), makeHttpRequestNode('wire_literal', literal),
    makeHttpRequestNode('wire_dynamic', dynamic), makeHttpRequestNode('wire_batch_path', batch),
    makeHttpRequestNode('wire_missing', missing), makeHttpRequestNode('wire_stale', stale),
    makeHttpRequestNode('wire_legacy_path', legacy), makeHttpRequestNode('wire_adjacent', adjacent)]);
  execFileSync('python', ['lib/tests/http-request-fields-runtime.py', 'paths'], { input: gen(project, 'R08'), stdio: ['pipe', 'pipe', 'pipe'] });
});

/** Проверяет, что параметры пути не переключают получателя на родительский или текущий ресурс. */
test('R09', 'Сегменты «.» и «..» из явной привязки не отправляются, остальные элементы пачки работают', () => {
  const url = 'https://example.test/items/';
  const values = ['.', '..', '{candidate}'];
  const nodes = values.map((value, i) => makeHttpRequestNode('wire_dots_' + i, {
    httpRequestUrl: url + value + '/status', httpRequestPathTemplate: '/items/{code}/status',
    httpRequestPathValues: [{ name: 'code', value }],
  }));
  nodes.push(makeHttpRequestNode('wire_dots_batch', { httpRequestUrl: url + '{item.code}/status',
    httpRequestPathTemplate: '/items/{code}/status', httpRequestPathValues: [{ name: 'code', value: '{item.code}' }],
    httpRequestBatchEnabled: true, httpRequestBatchSource: 'orders', httpRequestBatchItemVar: 'item', httpRequestBatchResultVariable: 'result' }));
  nodes.push(makeHttpRequestNode('wire_dots_legacy', { httpRequestUrl: url + '../file.txt',
    httpRequestPathTemplate: '/items/../{name}', httpRequestPathValues: [{ name: 'name', value: 'file.txt' }] }));
  nodes.push(makeHttpRequestNode('wire_dots_encoded', { httpRequestUrl: url + '%2E{suffix}/status',
    httpRequestPathTemplate: '/items/%2E{code}/status', httpRequestPathValues: [{ name: 'code', value: '{suffix}' }] }));
  execFileSync('python', ['lib/tests/http-request-fields-runtime.py', 'dots'], {
    input: gen(makeCleanProject([makeStartNode(), ...nodes]), 'R09'), stdio: ['pipe', 'pipe', 'pipe'],
  });
});

/** Проверяет исходное значение token на границе запроса, включая смешанные и пустые пачки. */
test('R10', 'Явное сохранение token из пути изолировано по пользователю и не пишет его в БД или журналы', () => {
  const origin = 'https://example.test';
  const base = { httpRequestPathTemplate: '/bot{token}/get', httpRequestPathTokenVariable: 'captured' };
  const definitions = {
    literal: { ...base, httpRequestUrl: origin + '/botdemo%2Flabel:local/get', httpRequestPathValues: [{ name: 'token', value: 'demo/label:local' }] },
    mixed: { ...base, httpRequestUrl: origin + '/botv%20{credential}/get', httpRequestPathValues: [{ name: 'token', value: 'v {credential}' }] },
    legacy: { httpRequestUrl: origin + '/bot{token}/get?same={token}', httpRequestPathTokenVariable: 'token' },
    query: { httpRequestUrl: origin + '/public?token={token}', httpRequestPathTokenVariable: 'captured' },
    stale: { ...base, httpRequestUrl: origin + '/other/{token}' },
    invalid: { ...base, httpRequestUrl: origin + '/bot{token}/get', httpRequestPathTokenVariable: 'bot_token' },
    blocked: { ...base, httpRequestUrl: origin + '/items/..', httpRequestPathTemplate: '/items/{token}', httpRequestPathValues: [{ name: 'token', value: '..' }] },
    batch: { ...base, httpRequestPathTemplate: '/bot{token}/{id}', httpRequestUrl: origin + '/bot{item.credential}/{item.id}',
      httpRequestPathValues: [{ name: 'token', value: '{item.credential}' }, { name: 'id', value: '{item.id}' }],
      httpRequestBatchEnabled: true, httpRequestBatchSource: 'orders', httpRequestBatchItemVar: 'item', httpRequestBatchResultVariable: 'result' },
  };
  const project = makeCleanProject([makeStartNode(), ...Object.entries(definitions).map(([id, data]) => makeHttpRequestNode('wire_token_' + id, data))]);
  execFileSync('python', ['lib/tests/http-request-fields-runtime.py', 'token'], { input: gen(project, 'R10'), stdio: ['pipe', 'pipe', 'pipe'] });
});

/** Включённый вывод token не должен попасть в журналы при обычном вводе или нажатии reply-кнопки. */
test('R11', 'Автоматические сообщения диагностики сохраняют события без полного словаря пользователя', () => {
  for (const [source, event] of [
    [generateHandleUserInput(inputState), 'Пустая конфигурация ожидания ввода'],
    [generateMultiSelectReply(replyState), 'Проверяем режим множественного выбора'],
  ]) {
    const logs = source.split('\n').filter(line => /logging\.(info|debug|warning|error)\(/.test(line));
    ok(logs.some(line => line.includes(event) && line.includes('{user_id}')), 'Диагностическое событие потеряно');
    ok(!logs.some(line => /\{user_data(?:\.get\(user_id(?:,\s*\{\})?\)|\[user_id\])?[!}:]/.test(line)),
      'В журнал передаются все переменные пользователя');
  }
});

/** Исполняет граф без сохранённых connections: выход ошибки — единственная ссылка на сообщение. */
test('R12', 'HTTP ведёт в выбранный выход по результату запроса и сохраняет старые сценарии', () => {
  const targets = { autoTransitionTo: 'wire_success', httpRequestErrorTarget: 'wire_failure' };
  const split = { ...targets, httpRequestRoutingMode: 'success_error' };
  const variants = {
    split,
    no_status: { ...split, httpRequestStatusVariable: '' },
    no_success: { ...split, autoTransitionTo: '' },
    no_failure: { ...split, httpRequestErrorTarget: '' },
    deleted_success: { ...split, autoTransitionTo: 'deleted_node' },
    deleted_failure: { ...split, httpRequestErrorTarget: 'deleted_node' },
    legacy: { autoTransitionTo: targets.autoTransitionTo },
    after: { ...targets, httpRequestRoutingMode: 'after_request' },
    batch: { ...split, httpRequestBatchEnabled: true, httpRequestBatchSource: 'items', httpRequestBatchResultVariable: 'results' },
  };
  const requests = Object.entries(variants).map(([name, data]) => makeHttpRequestNode('wire_' + name, {
    httpRequestUrl: 'https://routing.test/' + name, httpRequestStatusVariable: 'wire_status',
    httpRequestResponseFormat: 'json', httpRequestFollowRedirects: false, ...data,
  }));
  const project = makeCleanProject([makeCommandTriggerNode('wire_probe', '/probe', 'wire_split'), ...requests,
    makeMessageNode('wire_failure', 'Выход ошибки'), makeMessageNode('wire_success', 'Выход успеха')]);
  const code = gen(project, 'R12');
  execFileSync('python', ['-X', 'utf8', 'lib/tests/http-request-fields-runtime.py', 'outlets', 'command_trigger_wire_probe_handler'], {
    input: code, stdio: ['pipe', 'pipe', 'pipe'], timeout: 15_000,
  });
});

// ─── Итог ────────────────────────────────────────────────────────────────────

const passed = results.filter(r => r.passed).length;
const failed = results.filter(r => !r.passed).length;
const total = results.length;

console.log('\n╔══════════════════════════════════════════════════════════════╗');
const summary = `  Итог: ${passed}/${total} пройдено  |  Провалено: ${failed}`;
const padding = ' '.repeat(Math.max(0, 62 - summary.length));
console.log(`║${summary}${padding}║`);
console.log('╚══════════════════════════════════════════════════════════════╝');

if (failed > 0) {
  console.log('\nПровалившиеся тесты:');
  results.filter(r => !r.passed).forEach(r => {
    console.log(`  ❌ ${r.id}. ${r.name}`);
    console.log(`     ${r.note}`);
  });
  process.exit(1);
}
