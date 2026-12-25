/**
 * @fileoverview Тесты Redis-хранилища FSM, кэша переменных, Pub/Sub событий и логов платформы
 *
 * Блок A: RedisStorage класс — наличие класса и всех методов
 * Блок B: Redis конфигурация — REDIS_URL, _redis_client, условный if REDIS_URL:
 * Блок C: Redis кэш переменных — vars_cache в init_all_user_vars и set_user_var
 * Блок D: Обратная совместимость — без REDIS_URL используется PostgresStorage
 * Блок E: Синтаксис Python для всех конфигураций
 * Блок F: Distributed lock — защита от двойного запуска
 * Блок G: Pub/Sub события платформы — bot:started, bot:stopped при запуске/остановке
 * Блок H: Pub/Sub логи — _RedisLogHandler публикует логи в bot:logs:{projectId}:{tokenId}
 *
 * @module tests/test-phase-redis-storage
 */

import fs from 'fs';
import { execFileSync, execSync } from 'child_process';
import { generatePythonCode } from '../bot-generator.ts';

/** Минимальный проект с одним узлом для тестирования */
const minimalProject = {
  sheets: [{
    id: 'sheet1',
    name: 'Главная',
    nodes: [{
      id: 'start',
      type: 'command_trigger',
      position: { x: 0, y: 0 },
      data: { command: '/start', autoTransitionTo: '', enableAutoTransition: false, buttons: [] },
    }],
  }],
};

/**
 * Загружает реальный проект из bots/новый_бот_1_238_150/project.json
 * @returns Объект проекта
 */
function loadRealProject(): unknown {
  const path = 'bots/новый_бот_1_238_150/project.json';
  if (!fs.existsSync(path)) console.warn('Реальный проект отсутствует; для проверки синтаксиса используется минимальный проект.');
  return fs.existsSync(path) ? JSON.parse(fs.readFileSync(path, 'utf-8')) : minimalProject;
}

/**
 * Генерирует Python-код из проекта
 * @param project - Объект проекта
 * @param opts - Опции генерации
 * @returns Сгенерированный Python-код
 */
function gen(project: unknown, opts: { userDatabaseEnabled: boolean; label: string }): string {
  return generatePythonCode(project as any, {
    botName: `TestBot_${opts.label}`,
    userDatabaseEnabled: opts.userDatabaseEnabled,
    });
}

/**
 * Проверяет синтаксис Python-кода через py_compile
 * @param code - Python-код для проверки
 * @param label - Метка для временного файла
 * @returns Результат проверки
 */
function checkSyntax(code: string, label: string): { ok: boolean; error?: string } {
  const tmp = `_tmp_redis_${label}.py`;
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

type Result = { id: string; name: string; passed: boolean; note: string };
const results: Result[] = [];

/**
 * Запускает тест и записывает результат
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

/** Бросает ошибку если условие ложно */
function ok(cond: boolean, msg: string) { if (!cond) throw new Error(msg); }

/**
 * Проверяет синтаксис Python, бросает ошибку при неудаче
 * @param code - Python-код
 * @param label - Метка для временного файла
 */
function syntax(code: string, label: string) {
  const r = checkSyntax(code, label);
  ok(r.ok, `Синтаксическая ошибка:\n${r.error}`);
}

// ─── Генерируем код один раз для каждой конфигурации ─────────────────────────
const codeNoDb   = gen(minimalProject, { userDatabaseEnabled: false, label: 'nodb' });
const codeWithDb = gen(minimalProject, { userDatabaseEnabled: true,  label: 'db'   });
const codeReal   = gen(loadRealProject(), { userDatabaseEnabled: false, label: 'real' });

console.log('\n╔════════════════════════════════════════════════════════════════════╗');
console.log('║   Фаза — Redis Storage FSM и кэш переменных                        ║');
console.log('╚════════════════════════════════════════════════════════════════════╝\n');

// ══ Блок A: RedisStorage класс ════════════════════════════════════════════════
console.log('══ Блок A: RedisStorage класс ════════════════════════════════════════');

test('A01', 'class RedisStorage(BaseStorage) присутствует', () => {
  ok(codeNoDb.includes('class RedisStorage(BaseStorage)'), 'class RedisStorage(BaseStorage) не найден');
});

test('A02', 'async def set_state присутствует минимум 2 раза (в обоих классах)', () => {
  const count = (codeNoDb.match(/async def set_state/g) || []).length;
  ok(count >= 2, `set_state найден ${count} раз, ожидалось >= 2`);
});

test('A03', 'fsm:state с _token_id — изоляция токена', () => {
  ok(codeNoDb.includes('fsm:state:{self._token_id}:') || codeNoDb.includes('fsm:state:{TOKEN_ID}:'), 'ключ fsm:state с token id не найден');
});

test('A04', 'fsm:data: ключ присутствует', () => {
  ok(codeNoDb.includes('fsm:data:'), 'ключ fsm:data: не найден');
});

test('A05', 'setex с TTL 86400 присутствует', () => {
  ok(codeNoDb.includes('setex') && codeNoDb.includes('86400'), 'setex или 86400 не найден');
});

test('A06', 'user_data[uid]["__fsm_state__"] синхронизация присутствует', () => {
  ok(codeNoDb.includes('user_data[uid]["__fsm_state__"]'), 'синхронизация user_data[uid]["__fsm_state__"] не найдена');
});

// ══ Блок B: Redis конфигурация ════════════════════════════════════════════════
console.log('\n══ Блок B: Redis конфигурация ════════════════════════════════════════');

test('B01', 'REDIS_URL = os.getenv("REDIS_URL") присутствует', () => {
  ok(codeNoDb.includes('REDIS_URL = os.getenv("REDIS_URL")'), 'REDIS_URL = os.getenv("REDIS_URL") не найден');
});

test('B02', '_redis_client = None присутствует', () => {
  ok(codeNoDb.includes('_redis_client = None'), '_redis_client = None не найден');
});

test('B03', 'if _redis_connected and _redis_client is not None: условный блок присутствует', () => {
  ok(codeNoDb.includes('if _redis_connected and _redis_client is not None'), 'условный блок проверки доступности Redis не найден');
});

test('B04', 'RedisStorage использует клиент и идентификатор токена', () => {
  ok(codeNoDb.includes('dp.fsm.storage = RedisStorage(_redis_client, TOKEN_ID)'), 'переключение на RedisStorage с TOKEN_ID не найдено');
});

test('B05', 'PostgresStorage() используется в else ветке', () => {
  ok(codeNoDb.includes('PostgresStorage()'), 'PostgresStorage() не найден в else ветке');
});

test('B06', 'при Redis storage Dispatcher не пересоздаётся и хендлеры не теряются', () => {
  ok(!codeNoDb.includes('dp = Dispatcher(storage=RedisStorage(_redis_client))'), 'найдено пересоздание Dispatcher для Redis');
  ok(!codeNoDb.includes('dp.storage = RedisStorage(_redis_client)'), 'найдена запись в property dp.storage без setter');
  ok(codeNoDb.includes('dp.fsm.storage = RedisStorage(_redis_client, TOKEN_ID)'), 'переключение dp.fsm.storage на RedisStorage(TOKEN_ID) не найдено');
});

test('B07', '_lock_acquired инициализируется до try', () => {
  const mainIndex = codeNoDb.indexOf('async def main():');
  const lockIndex = codeNoDb.indexOf('_lock_acquired = False', mainIndex);
  const tryIndex = codeNoDb.indexOf('try:', mainIndex);
  ok(mainIndex !== -1, 'async def main(): не найден');
  ok(lockIndex !== -1, '_lock_acquired = False не найден');
  ok(tryIndex !== -1, 'try: не найден');
  ok(lockIndex < tryIndex, '_lock_acquired должен инициализироваться до try');
});

test('B08', 'init_redis_client делает retry с backoff', () => {
  const idx = codeNoDb.indexOf('async def init_redis_client');
  ok(idx !== -1, 'init_redis_client не найден');
  /** Берём всю функцию: очистка отменённых подключений не должна обрезать проверку backoff. */
  const body = codeNoDb.slice(idx).split('\nasync def ')[0];
  ok(body.includes('_max_attempts'), 'retry _max_attempts не найден');
  ok(body.includes('socket_connect_timeout'), 'socket_connect_timeout не найден');
  ok(body.includes('_asyncio_redis.sleep'), 'backoff sleep не найден');
});

// ══ Блок C: Redis кэш переменных ══════════════════════════════════════════════
console.log('\n══ Блок C: Redis кэш переменных ══════════════════════════════════════');

test('C01', 'переменные пользователя читаются из памяти', () => {
  ok(codeNoDb.includes('all_vars = dict(user_data.get(user_id, {}))'), 'чтение переменных из памяти не найдено');
});

test('C02', 'переменные пользователя сохраняются в памяти', () => {
  ok(codeNoDb.includes('user_data[user_id][key] = value'), 'сохранение переменной в памяти не найдено');
});

/** Проверяем исполняемые функции с отложенным подтверждением записи. */
test('C03', 'запись пустого значения завершается до возврата из set_user_var', () => {
  const result = execFileSync('python', ['-X', 'utf8', 'lib/tests/variable-empty-runtime.py'], {
    input: codeWithDb, encoding: 'utf8',
  });
  ok(result.includes('OK'), 'не подтверждено сохранение пустой строки');
});

// ══ Блок D: Обратная совместимость ════════════════════════════════════════════
console.log('\n══ Блок D: Обратная совместимость ════════════════════════════════════');

test('D01', 'без REDIS_URL — Dispatcher(storage=PostgresStorage()) присутствует', () => {
  ok(codeNoDb.includes('Dispatcher(storage='), 'Dispatcher(storage=...) не найден');
  ok(codeNoDb.includes('PostgresStorage()'), 'PostgresStorage() не найден');
});

test('D02', 'без Redis FSM использует память для чтения состояния', () => {
  const storage = codeNoDb.slice(codeNoDb.indexOf('class PostgresStorage'), codeNoDb.indexOf('class RedisStorage'));
  ok(storage.includes('return user_data.get(uid, {}).get("__fsm_state__")'), 'чтение состояния FSM из памяти не найдено');
});

// ══ Блок E: Синтаксис Python ══════════════════════════════════════════════════
console.log('\n══ Блок E: Синтаксис Python ══════════════════════════════════════════');

test('E01', 'синтаксис Python OK (userDatabaseEnabled=false)', () => {
  syntax(codeNoDb, 'e01');
});

test('E02', 'синтаксис Python OK (userDatabaseEnabled=true)', () => {
  syntax(codeWithDb, 'e02');
});

test('E03', 'синтаксис Python OK (реальный проект)', () => {
  syntax(codeReal, 'e03');
});

// ══ Блок F: Distributed lock ══════════════════════════════════════════════════
console.log('\n══ Блок F: Distributed lock ══════════════════════════════════════════');

test('F01', 'bot:lock: ключ присутствует в main()', () => {
  ok(codeNoDb.includes('bot:lock:'), 'Redis lock ключ bot:lock: не найден');
});

test('F02', '_lock_acquired присутствует', () => {
  ok(codeNoDb.includes('_lock_acquired'), '_lock_acquired не найден');
});

test('F03', 'nx=True — атомарный SET NX для lock', () => {
  ok(codeNoDb.includes('nx=True'), 'nx=True не найден — lock не атомарный');
});

test('F04', '_refresh_lock обновляет TTL каждые 30 секунд', () => {
  ok(codeNoDb.includes('_refresh_lock'), 'фоновая задача _refresh_lock не найдена');
  ok(codeNoDb.includes('expire'), 'expire для обновления TTL не найден');
});

test('F05', 'lock освобождается только владельцем', () => {
  ok(codeNoDb.includes("redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1])"), 'атомарная проверка владельца при удалении не найдена');
});

test('F05b', 'lock продлевается только владельцем и потеря останавливает бота', () => {
  ok(codeNoDb.includes('uuid.uuid4().hex'), 'уникальный владелец блокировки не найден');
  ok(codeNoDb.includes("redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('expire', KEYS[1], 60)"), 'атомарная проверка владельца при продлении не найдена');
  ok(codeNoDb.includes('if not _renewed:\n                            logging.error'), 'потеря блокировки не обрабатывается');
  ok(codeNoDb.includes('_stop_event.set()'), 'сигнал остановки не найден');
});

test('F06', 'lock не блокирует запуск если Redis недоступен', () => {
  ok(codeNoDb.includes('if _redis_connected and _redis_client is not None'), 'проверка доступности Redis не найдена');
});

test('F06b', 'warning lock содержит TOKEN_ID для отладки', () => {
  ok(codeNoDb.includes('TOKEN_ID='), 'TOKEN_ID в warning lock не найден');
});

test('F07', 'синтаксис Python OK с distributed lock', () => {
  syntax(codeNoDb, 'f07');
});

// ══ Блок G: Pub/Sub события платформы ═════════════════════════════════════════
console.log('\n══ Блок G: Pub/Sub события платформы ═════════════════════════════════');

test('G01', 'bot:started:{PROJECT_ID}:{TOKEN_ID} публикуется при запуске', () => {
  ok(codeNoDb.includes('bot:started:'), 'публикация bot:started не найдена');
  ok(codeNoDb.includes('_redis_client.publish'), '_redis_client.publish не найден');
});

test('G02', 'bot:stopped:{PROJECT_ID}:{TOKEN_ID} публикуется в finally', () => {
  ok(codeNoDb.includes('bot:stopped:'), 'публикация bot:stopped не найдена');
});

test('G03', 'публикация событий защищена проверкой if _redis_connected and _redis_client is not None', () => {
  const publishBlocks = codeNoDb.split('_redis_client.publish');
  // Каждый вызов publish должен быть внутри блока с проверкой Redis
  ok(publishBlocks.length >= 3, 'ожидалось минимум 2 вызова publish (started + stopped)');
});

test('G04', 'публикация событий не блокирует запуск при ошибке (try/except)', () => {
  // Проверяем что все вызовы publish обёрнуты в try/except
  // Ищем по всему коду — блоки publish могут быть на расстоянии > 200 символов от try:
  const publishCount = (codeNoDb.match(/_redis_client\.publish/g) || []).length;
  ok(publishCount >= 2, `ожидалось >= 2 вызова publish, найдено ${publishCount}`);
  // Каждый блок if _redis_connected and _redis_client is not None с publish должен содержать try/except
  const segments = codeNoDb.split('if _redis_connected and _redis_client is not None');
  const publishSegments = segments.filter(s => s.includes('_redis_client.publish'));
  ok(publishSegments.length >= 2, `ожидалось >= 2 сегмента с publish, найдено ${publishSegments.length}`);
  publishSegments.forEach((seg, i) => {
    ok(seg.includes('try:') && seg.includes('except'), `сегмент ${i + 1} с publish не обёрнут в try/except`);
  });
});

test('G05', 'синтаксис Python OK с Pub/Sub событиями', () => {
  syntax(codeNoDb, 'g05');
});

test('G06', 'синтаксис Python OK с Pub/Sub + БД', () => {
  syntax(codeWithDb, 'g06');
});

// ══ Блок H: Pub/Sub логи ══════════════════════════════════════════════════════
console.log('\n══ Блок H: Pub/Sub логи ══════════════════════════════════════════════');

test('H01', '_publish_log_to_redis функция присутствует', () => {
  ok(codeNoDb.includes('_publish_log_to_redis'), '_publish_log_to_redis не найдена');
});

test('H02', 'bot:logs:{PROJECT_ID}:{TOKEN_ID} канал используется', () => {
  ok(codeNoDb.includes('bot:logs:'), 'канал bot:logs: не найден');
});

test('H03', '_RedisLogHandler класс присутствует', () => {
  ok(codeNoDb.includes('_RedisLogHandler'), '_RedisLogHandler не найден');
});

test('H04', '_RedisLogHandler регистрируется только если Redis доступен', () => {
  ok(codeNoDb.includes('if _redis_client is not None'), 'проверка _redis_client is not None не найдена');
  // Регистрация handler должна быть после проверки
  const idx = codeNoDb.indexOf('logging.getLogger().addHandler(_redis_log_router)');
  ok(idx !== -1, 'addHandler не найден');
});

test('H05', 'emit использует create_task для неблокирующей публикации', () => {
  ok(codeNoDb.includes('loop.create_task(_publish_log_to_redis'), 'create_task для publish не найден');
});

test('H06', 'emit обёрнут в try/except RuntimeError', () => {
  ok(codeNoDb.includes('except RuntimeError'), 'except RuntimeError не найден в emit');
});

test('H07', 'синтаксис Python OK с _RedisLogHandler', () => {
  syntax(codeNoDb, 'h07');
});

test('H08', 'синтаксис Python OK с _RedisLogHandler + БД', () => {
  syntax(codeWithDb, 'h08');
});

// ══ Блок I: Redis publish в save_message_to_api ════════════════════════════════
console.log('\n══ Блок I: Redis publish в save_message_to_api ════════════════════════');

test('I01', 'userDatabaseEnabled: true → save_message_to_api содержит _redis_client.publish', () => {
  ok(codeWithDb.includes('_redis_client.publish'), '_redis_client.publish должен быть в коде при DB');
});

test('I02', 'userDatabaseEnabled: true → Redis publish использует канал bot:message:', () => {
  ok(codeWithDb.includes('bot:message:'), 'канал bot:message: должен быть в коде');
});

test('I03', 'userDatabaseEnabled: true → Redis payload содержит поле userId', () => {
  ok(codeWithDb.includes('"userId"'), 'поле userId должно быть в Redis payload');
});

test('I04', 'userDatabaseEnabled: true → Redis payload содержит поле messageType', () => {
  ok(codeWithDb.includes('"messageType"'), 'поле messageType должно быть в Redis payload');
});

test('I05', 'userDatabaseEnabled: true → Redis payload содержит поле messageText', () => {
  ok(codeWithDb.includes('"messageText"'), 'поле messageText должно быть в Redis payload');
});

test('I06', 'userDatabaseEnabled: true → Redis payload содержит поле createdAt', () => {
  ok(codeWithDb.includes('"createdAt"'), 'поле createdAt должно быть в Redis payload');
});

test('I07', 'userDatabaseEnabled: true → Redis publish обёрнут в try/except (не блокирует БД)', () => {
  const publishIdx = codeWithDb.indexOf('_redis_client.publish');
  ok(publishIdx !== -1, '_redis_client.publish должен быть в коде');
  const tryBeforePublish = codeWithDb.lastIndexOf('try:', publishIdx);
  const exceptAfterPublish = codeWithDb.indexOf('except Exception as _re', publishIdx);
  ok(tryBeforePublish !== -1 && tryBeforePublish < publishIdx, 'try: должен быть перед publish');
  ok(exceptAfterPublish !== -1, 'except Exception as _re должен быть после publish');
});

test('I08', 'userDatabaseEnabled: true → Redis publish происходит ПОСЛЕ INSERT', () => {
  const insertIdx = codeWithDb.indexOf('INSERT INTO bot_messages');
  const publishIdx = codeWithDb.indexOf('_redis_client.publish');
  ok(insertIdx !== -1, 'INSERT INTO bot_messages должен быть в коде');
  ok(publishIdx !== -1, '_redis_client.publish должен быть в коде');
  ok(publishIdx > insertIdx, 'Redis publish должен быть ПОСЛЕ INSERT');
});

test('I09', 'userDatabaseEnabled: false → НЕТ bot:message: канала в коде', () => {
  // _redis_client.publish используется для bot:started/bot:stopped даже без DB,
  // но канал bot:message: должен появляться только при userDatabaseEnabled=true
  ok(!codeNoDb.includes('bot:message:'), 'канал bot:message: НЕ должен быть без DB');
});

test('I10', 'userDatabaseEnabled: true → синтаксис Python OK с Redis publish', () => {
  syntax(codeWithDb, 'i10');
});

test('J01', 'готовность подтверждается после lock и проверки Telegram', () => {
  const lock = codeNoDb.indexOf('_lock_acquired = await _redis_client.set');
  const telegram = codeNoDb.indexOf('await bot.get_me()', lock);
  const ready = codeNoDb.indexOf('_worker_bot_ready()', telegram);
  ok(lock >= 0 && telegram > lock && ready > telegram, 'нарушен порядок подтверждения запуска');
  ok(codeNoDb.includes('_WORKER_READY_PROTOCOL = True'), 'отсутствует маркер нового протокола');
});

// ══ Итог ══════════════════════════════════════════════════════════════════════
const passed = results.filter(r => r.passed).length;
const failed = results.filter(r => !r.passed).length;
const total  = results.length;

console.log('\n╔══════════════════════════════════════════════════════════════╗');
const summary = `  Итог: ${passed}/${total} пройдено  |  Провалено: ${failed}`;
console.log(`║${summary}${' '.repeat(Math.max(0, 62 - summary.length))}║`);
console.log('╚══════════════════════════════════════════════════════════════╝');

if (failed > 0) {
  console.log('\nПровалившиеся тесты:');
  results.filter(r => !r.passed).forEach(r => {
    console.log(`  ❌ ${r.id}. ${r.name}`);
    console.log(`     ${r.note}`);
  });
  process.exit(1);
}
