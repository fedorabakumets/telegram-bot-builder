/**
 * @fileoverview Фаза 23 — Трекинг пользователей в базе данных
 * @module tests/test-phase23-database-tracking
 *
 * Блок A: Новые поля в save_user_to_db
 *   A01: is_premium передаётся в SQL
 *   A02: is_bot передаётся в SQL
 *   A03: language_code передаётся в SQL
 *   A04: deep_link_param передаётся в SQL
 *   A05: referrer_id передаётся в SQL
 *   A06: deep_link_param не перезаписывается при повторном визите (COALESCE)
 *   A07: referrer_id не перезаписывается при повторном визите (COALESCE)
 *   A08: синтаксис Python OK
 *   A09: sync_user_attribution_to_db для колонок deep_link_param/referrer_id
 */

import fs from 'fs';
import { fileURLToPath } from 'url';
import { execFileSync, execSync } from 'child_process';
import { generateHandleUserInput } from '../templates/handle-user-input/handle-user-input.renderer.ts';
import { generateSaveToDatabaseTable } from '../templates/database/save-to-database-table.renderer.ts';
import { generateMultiSelectCheck } from '../templates/keyboard-handlers/multiselect-check/multiselect-check.renderer.ts';
import { validParamsWithMultiSelect } from '../templates/keyboard-handlers/multiselect-check/multiselect-check.fixture.ts';
import { generateDatabaseCode } from '../templates/database/database-code.renderer.ts';
import { generateDatabase } from '../templates/database/database.renderer.ts';
import { generatePythonCode } from '../bot-generator.ts';
import { generateDatabaseVariablesCode } from '../templates/database/database-variables.renderer.ts';
import { generateBroadcastClient } from '../templates/broadcast-client/broadcast-client.renderer.ts';
import { generateGroupHandlers } from '../templates/group-handlers/group-handlers.renderer.ts';

/** Структура результата одного теста */
type R = { id: string; name: string; passed: boolean; note: string };
const results: R[] = [];

/**
 * Запускает тест и записывает результат
 * @param id - Идентификатор теста
 * @param name - Название теста
 * @param fn - Функция теста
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
 * @param cond - Условие для проверки
 * @param msg - Сообщение об ошибке при провале
 */
function ok(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

/**
 * Проверяет синтаксис Python-кода через py_compile
 * @param code - Python-код для проверки
 * @param label - Метка для временного файла
 * @returns Результат проверки с флагом ok и опциональной ошибкой
 */
function checkSyntax(code: string, label: string): { ok: boolean; error?: string } {
  const tmp = `_tmp_p23db_${label}.py`;
  fs.writeFileSync(tmp, code, 'utf-8');
  try {
    execSync(`python -m py_compile ${tmp}`, { stdio: 'pipe' });
    fs.unlinkSync(tmp);
    return { ok: true };
  } catch (e: any) {
    try { fs.unlinkSync(tmp); } catch {}
    return { ok: false, error: e.stderr?.toString() ?? String(e) };
  }
}

// ─── Шапка ───────────────────────────────────────────────────────────────────

console.log('\n╔══════════════════════════════════════════════════════════════╗');
console.log('║   Фаза 23 — Трекинг пользователей в базе данных             ║');
console.log('╚══════════════════════════════════════════════════════════════╝\n');

console.log('── Блок A: Новые поля в save_user_to_db ──────────────────────────────');

/** Генерируем код один раз для всех тестов */
const dbCode = generateDatabase({ userDatabaseEnabled: true });

test('A01', 'is_premium передаётся в SQL', () => {
  ok(dbCode.includes('is_premium: bool = False'), 'параметр is_premium должен быть в сигнатуре');
  ok(dbCode.includes('is_premium'), 'is_premium должен быть в SQL INSERT');
});

test('A02', 'is_bot передаётся в SQL', () => {
  ok(dbCode.includes('is_bot: bool = False'), 'параметр is_bot должен быть в сигнатуре');
  ok(dbCode.includes('is_bot'), 'is_bot должен быть в SQL INSERT');
});

test('A03', 'language_code передаётся в SQL', () => {
  ok(dbCode.includes('language_code: str = None'), 'параметр language_code должен быть в сигнатуре');
  ok(dbCode.includes('language_code'), 'language_code должен быть в SQL INSERT');
});

test('A04', 'deep_link_param передаётся в SQL', () => {
  ok(dbCode.includes('deep_link_param: str = None'), 'параметр deep_link_param должен быть в сигнатуре');
  ok(dbCode.includes('deep_link_param'), 'deep_link_param должен быть в SQL INSERT');
});

test('A05', 'referrer_id передаётся в SQL', () => {
  ok(dbCode.includes('referrer_id: str = None'), 'параметр referrer_id должен быть в сигнатуре');
  ok(dbCode.includes('referrer_id'), 'referrer_id должен быть в SQL INSERT');
});

test('A06', 'deep_link_param не перезаписывается при повторном визите (COALESCE)', () => {
  // COALESCE(bot_users.deep_link_param, EXCLUDED.deep_link_param) — сохраняем старое значение
  ok(
    dbCode.includes('COALESCE(bot_users.deep_link_param, EXCLUDED.deep_link_param)'),
    'COALESCE для deep_link_param должен быть в ON CONFLICT DO UPDATE'
  );
});

test('A07', 'referrer_id не перезаписывается при повторном визите (COALESCE)', () => {
  // COALESCE(bot_users.referrer_id, EXCLUDED.referrer_id) — сохраняем старое значение
  ok(
    dbCode.includes('COALESCE(bot_users.referrer_id, EXCLUDED.referrer_id)'),
    'COALESCE для referrer_id должен быть в ON CONFLICT DO UPDATE'
  );
});

test('A08', 'синтаксис Python OK', () => {
  const r = checkSyntax(dbCode, 'a08');
  ok(r.ok, `Синтаксическая ошибка в database.py:\n${r.error}`);
});

test('A09', 'sync_user_attribution_to_db записывает deep_link_param/referrer_id в колонки', () => {
  ok(dbCode.includes('async def sync_user_attribution_to_db'), 'функция sync_user_attribution_to_db должна быть в коде');
  ok(
    dbCode.includes('COALESCE(bot_users.deep_link_param, EXCLUDED.deep_link_param)'),
    'COALESCE для deep_link_param должен быть в sync_user_attribution_to_db'
  );
  ok(
    dbCode.includes('COALESCE(bot_users.referrer_id, EXCLUDED.referrer_id)'),
    'COALESCE для referrer_id должен быть в sync_user_attribution_to_db'
  );
});

console.log('── Блок B: роль bot_runtime выключена и включена ────────────────────');

/** Код init_database без роли: CREATE TABLE остаётся */
const dbOff = generateDatabase({ userDatabaseEnabled: true, botRuntimeRole: false });
/** Код init_database с ролью: set_config, без CREATE TABLE */
const dbOn = generateDatabase({ userDatabaseEnabled: true, botRuntimeRole: true });

test('B01', 'без роли init_database создаёт таблицы и не вызывает set_config', () => {
  ok(dbOff.includes('CREATE TABLE IF NOT EXISTS bot_users'), 'CREATE TABLE bot_users должен остаться');
  ok(dbOff.includes('CREATE TABLE IF NOT EXISTS bot_messages'), 'CREATE TABLE bot_messages должен остаться');
  ok(!dbOff.includes('set_config'), 'set_config не генерируется без роли');
});

test('B02', 'с ролью нет CREATE TABLE и есть set_config project_id и token_id', () => {
  ok(!dbOn.includes('CREATE TABLE'), 'схему создаёт панель, CREATE TABLE в боте нет');
  ok(dbOn.includes("set_config('app.project_id'"), 'app.project_id выставляется на соединении');
  ok(dbOn.includes("set_config('app.token_id'"), 'app.token_id выставляется на соединении');
  ok(dbOn.includes('str(PROJECT_ID)'), 'PROJECT_ID бота уходит в set_config');
  ok(dbOn.includes('str(TOKEN_ID)'), 'TOKEN_ID бота уходит в set_config');
  ok(dbOn.includes('init=_set_bot_runtime_scope'), 'callback висит на create_pool');
});

test('B03', 'синтаксис init_database с ролью OK', () => {
  const r = checkSyntax(dbOn, 'b03');
  ok(r.ok, `Синтаксическая ошибка:\n${r.error}`);
});

test('B04', 'переменные Telegram: без роли таблица, с ролью USERBOT_*', () => {
  const off = generateDatabaseVariablesCode('        ', ['tg_session'], false);
  const on = generateDatabaseVariablesCode('        ', ['tg_session'], true);
  ok(off.includes('SELECT * FROM user_telegram_settings'), 'без роли читается user_telegram_settings');
  ok(!off.includes('USERBOT_SESSION_STRING'), 'без роли USERBOT_* не подставляется');
  ok(on.includes('USERBOT_SESSION_STRING'), 'с ролью сессия из USERBOT_SESSION_STRING');
  ok(on.includes('USERBOT_API_ID') && on.includes('USERBOT_API_HASH'), 'api_id и api_hash из USERBOT_*');
  ok(!on.includes('SELECT * FROM user_telegram_settings'), 'с ролью таблица не читается');
});

test('B05', 'broadcast-client: без роли user_telegram_settings, с ролью USERBOT_*', () => {
  const off = generateBroadcastClient({ nodeId: 'broadcast_1', broadcastNodes: [] });
  const on = generateBroadcastClient({ nodeId: 'broadcast_1', broadcastNodes: [], botRuntimeRole: true });
  ok(off.includes('user_telegram_settings'), 'без роли сессия из user_telegram_settings');
  ok(!off.includes('USERBOT_SESSION_STRING'), 'без роли USERBOT_* нет');
  ok(on.includes('USERBOT_SESSION_STRING'), 'с ролью сессия из USERBOT_*');
  ok(!on.includes('user_telegram_settings'), 'с ролью таблица не читается');
  ok(on.includes('app = userbot_client'), 'текстовая рассылка использует общий клиент');
  ok(on.replaceAll('\r\n', '\n').includes('if not _shared_account:\n            await app.disconnect()'), 'рассылка не закрывает общий клиент');
});

test('B06', 'group_activity пишется только без роли', () => {
  const groups = [{ name: 'support', groupId: '-1001', isAdmin: 0, settings: {} }] as never;
  const off = generateGroupHandlers(groups, false);
  const on = generateGroupHandlers(groups, true);
  ok(off.includes('INSERT INTO group_activity'), 'без роли запись в шаблоне остаётся');
  ok(!on.includes('group_activity'), 'с ролью запись не генерируется');
});

/** Проверяет доступность и выполнение функции времени в полном боте со сбором ответа. */
test('C00', 'ввод без БД и без логирования имеет исполняемую функцию времени', () => {
  for (const userDatabaseEnabled of [false, true]) {
    const code = generatePythonCode({
      nodes: [{
        id: 'password_input', type: 'input', position: { x: 0, y: 0 },
        data: { inputType: 'text', inputVariable: 'password', saveToDatabase: false },
      }],
      connections: [],
    } as any, { botName: 'Password', userDatabaseEnabled });
    ok(code.includes('timestamp = get_moscow_time()'), 'должен генерироваться вызов из обработчика ввода');
    const output = execFileSync('python', ['-c', [
      'import ast, re, sys',
      'source = sys.stdin.read()',
      'compile(source, "bot.py", "exec")',
      'tree = ast.parse(source)',
      'helpers = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "get_moscow_time"]',
      'assert len(helpers) == 1, "Ожидалось одно определение get_moscow_time"',
      'scope = {}',
      'exec(compile(ast.Module(body=helpers, type_ignores=[]), "helper.py", "exec"), scope)',
      String.raw`assert re.fullmatch(r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}", scope["get_moscow_time"]())`,
      'print("OK")',
    ].join('\n')], { input: code, encoding: 'utf8' });
    ok(output.includes('OK'), 'функция времени должна выполняться без зависимостей от БД');
  }
});

/** Проверяет запись и восстановление на исполняемых сгенерированных функциях Python. */
test('C01', 'атомарная запись, повторы временных сбоев и безопасные логи', () => {
  const harness = new URL('./database-write-resilience.py', import.meta.url);
  const output = execFileSync('python', ['-X', 'utf8', fileURLToPath(harness)], {
    input: dbCode,
    encoding: 'utf8',
  });
  ok(output.includes('пройдены'), 'исполняемые проверки должны завершиться успешно');
});

/** Проверяет путь сохранения мультивыбора без соседнего узла сбора ввода. */
test('C02', 'мультивыбор сохраняет только один ключ без перезаписи остальных переменных', () => {
  const code = generateDatabaseCode(true, [{ type: 'message', data: { allowMultipleSelection: true } }]);
  ok(code.includes('return await update_user_variable_in_db(user_id, variable_name, variable_value)'), 'нет вызова из save_user_data_to_db');
  ok(code.includes('return await update_user_data_in_db(user_id, variable_name, variable_value)'), 'не используется атомарная функция');
  ok(code.includes('json.dumps({data_key: data_value}, ensure_ascii=False)'), 'передан полный объект');
  ok(!code.includes('UPDATE bot_users SET user_data = $1 WHERE'), 'осталась запись устаревшего снимка');
});

/** Проверяет тот же контракт для пользовательского ввода, замены и дополнения списка. */
test('C03', 'обработчики ответов не записывают снимок всей карточки', () => {
  ok(generateMultiSelectCheck(validParamsWithMultiSelect).includes('await save_user_data_to_db(user_id'), 'кнопка завершения не сохраняет ответ');
  ok(generateHandleUserInput().includes('await update_user_data_in_db(user_id, variable_name, response_data)'), 'ввод обходит атомарную запись');
  for (const appendMode of [true, false]) {
    const code = generateSaveToDatabaseTable({ variableName: 'interests', valueExpression: 'answer', appendMode });
    ok(code.includes('jsonb_build_object($1::text') && !code.includes('SELECT user_data'), 'ожидалось обновление одного ключа');
    ok(code.includes('user_data -> $1::text') === appendMode, 'предыдущее значение нужно только при дополнении');
  }
});

// ─── Итоги ───────────────────────────────────────────────────────────────────

const passed = results.filter(r => r.passed).length;
const failed = results.filter(r => !r.passed).length;

console.log('\n──────────────────────────────────────────────────────────────────');
console.log(`Итого: ${passed} пройдено, ${failed} провалено из ${results.length}`);

if (failed > 0) {
  console.log('\nПровалившиеся тесты:');
  results.filter(r => !r.passed).forEach(r => {
    console.log(`  ❌ ${r.id}. ${r.name}`);
    console.log(`     → ${r.note}`);
  });
  process.exit(1);
} else {
  console.log('\n✅ Все тесты прошли успешно!');
}
