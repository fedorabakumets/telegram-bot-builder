/** @fileoverview Фаза 103. Исполнение сгенерированных операций таблицы с именами и подписями колонок. */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { it } from 'node:test';
import type { Node } from '@shared/schema';
import { generateBotTableHandlers } from '../templates/bot-table/bot-table.renderer';

/**
 * Создаёт узел таблицы с заданной операцией.
 * @param id - Имя обработчика в тесте
 * @param operation - Операция таблицы
 * @param data - Дополнительные параметры операции
 * @returns Узел для генератора Python
 */
function table(id: string, operation: string, data: Record<string, unknown>): Node {
  return { id, type: 'bot_table', position: { x: 0, y: 0 }, data: { tableName: 'clients', operation, ...data } } as Node;
}

it('разрешает подписи без создания дубликатов колонок и сохраняет приоритет внутренних имён', () => {
  const where = [{ column: 'Клиент', value: '42' }];
  const code = generateBotTableHandlers([
    table('read', 'read', { where, saveResultTo: 'result' }),
    /** Один и тот же результат переиспользуется разными форматами чтения. */
    ...['first_row', 'random_row', 'scalar', 'count', 'all_rows'].map(resultFormat =>
      table('reuse_' + resultFormat, 'read', { where, resultFormat, saveResultTo: 'result' })),
    table('short', 'read', { where, returnColumns: ['uid'], saveResultTo: 'result' }),
    table('missing', 'read', { tableName: 'missing', saveResultTo: 'result' }),
    table('no_target', 'read', { where }),
    table('ordered', 'read', { orderBy: 'Город', orderDirection: 'desc', returnColumns: ['Город', 'city'], resultFormat: 'all_rows', saveResultTo: 'ordered' }),
    table('total', 'sum', { aggregateColumn: 'Клиент', saveResultTo: 'sum' }),
    table('cities', 'distinct', { aggregateColumn: 'Город', saveResultTo: 'cities' }),
    table('count', 'count', { where, saveResultTo: 'count' }),
    table('remove', 'delete', { where }),
    table('collision', 'insert', { row: { Город: 'Омск', city: 'Уфа' } }),
    table('change', 'update', { where, updates: [{ column: 'Город', op: 'set', value: 'Омск' }] }),
    table('patch', 'upsert', { key: 'uid', row: { Клиент: '42', Город: 'Уфа' }, onConflict: 'patch' }),
    table('reverse', 'upsert', { key: 'Клиент', row: { uid: '42', city: 'Тула' }, onConflict: 'patch' }),
    table('add', 'insert', { row: { Клиент: '43', Город: 'Сочи' } }),
    table('duplicate', 'insert', { row: { Повтор: 'не записывать' } }),
  ]);
  const scenario = `
from __future__ import annotations
import asyncio, json, logging
from types import SimpleNamespace
from contextlib import asynccontextmanager

dp = SimpleNamespace(callback_query=lambda predicate: lambda handler: handler)
event = SimpleNamespace(from_user=SimpleNamespace(id=1))
PROJECT_ID, user_data = 7, {}
errors, writes = [], []
logging.error = errors.append
cols = [
    dict(id=1, name='uid', settings={'displayName': 'Клиент'}),
    dict(id=2, name='city', settings=json.dumps({'displayName': 'Город'})),
    dict(id=3, name='shadow', settings={'displayName': 'uid'}),
    dict(id=4, name='first', settings={'displayName': 'Повтор'}),
    dict(id=5, name='second', settings={'displayName': 'Повтор'}),
]
rows = [dict(id=10, row_index=0, data={'1':'41', '2':'Москва'}),
        dict(id=11, row_index=1, data=json.dumps({'1':'42', '2':'Пермь'}))]

async def init_all_user_vars(user_id):
    return {'result.old_from_db': 'старое', **user_data[user_id]}
def replace_variables_in_text(value, *args): return value

class Pool:
    @asynccontextmanager
    async def acquire(self): yield self
    async def fetch(self, sql, *args):
        if 'FROM bot_table_columns' in sql:
            assert 'settings' in sql, sql
            return cols
        assert 'FROM bot_table_rows' in sql, sql
        return rows
    async def fetchrow(self, sql, *args):
        if 'FROM bot_tables' in sql: return None if args[1] == 'missing' else dict(id=1)
        assert sql.startswith('UPDATE bot_table_rows'), sql
        writes.append(('patch', json.loads(args[0]), args[1]))
        return dict(data=args[0])
    async def fetchval(self, sql, *args):
        assert 'MAX(row_index)' in sql, sql
        return 1
    async def execute(self, sql, *args):
        if sql.startswith('DELETE FROM bot_table_rows'):
            writes.append(('delete', *args))
            return
        if sql.startswith('INSERT INTO bot_table_rows'):
            writes.append(('insert', json.loads(args[-1])))
        else:
            assert sql.startswith('UPDATE bot_table_rows'), sql
            writes.append(('update', *args))

db_pool = Pool()
${code}

async def run():
    resolve = _bt_column_names(cols)
    assert resolve('uid') == 'uid'
    try: resolve('Повтор')
    except ValueError: pass
    else: raise AssertionError('Неоднозначная подпись принята')
    await handle_callback_read(event)
    assert user_data[1].get('result.city') == 'Пермь', (errors, user_data)
    assert user_data[1]['result.Город'] == 'Пермь'
    await handle_callback_ordered(event)
    await handle_callback_total(event)
    await handle_callback_cities(event)
    await handle_callback_count(event)
    assert not errors, errors
    assert user_data[1]['ordered'] == [{'Город':'Пермь'}, {'Город':'Москва'}], user_data
    assert float(user_data[1]['sum']) == 83
    assert json.loads(user_data[1]['cities']) == ['Москва', 'Пермь']
    assert user_data[1]['count'] == '1'
    await handle_callback_change(event)
    await handle_callback_patch(event)
    await handle_callback_reverse(event)
    await handle_callback_add(event)
    assert not errors, errors
    assert writes == [
        ('update', '2', 'Омск', 11),
        ('patch', {'1':'42', '2':'Уфа'}, 11),
        ('patch', {'1':'42', '2':'Тула'}, 11),
        ('insert', {'1':'43', '2':'Сочи'}),
    ], writes
    await handle_callback_duplicate(event)
    assert len(errors) == 1 and len(writes) == 4, (errors, writes)
    await handle_callback_collision(event)
    assert len(errors) == 2 and len(writes) == 4, (errors, writes)
    await handle_callback_remove(event)
    assert writes[4:] == [('delete', 11)], (errors, writes)

    # Последовательное чтение с другим набором колонок не оставляет прежние имена и подписи.
    profile = user_data[1]
    profile['result_extra.city'] = 'другая переменная'
    user_data[2] = {'result.city': 'другой пользователь'}
    await handle_callback_short(event)
    assert profile['result'] == {'uid': '42'} and profile['result.uid'] == '42', profile
    assert profile['result.city'] == profile['result.Город'] == profile['result.old_from_db'] == ''
    await handle_callback_missing(event)
    assert profile['result'] == profile['result.uid'] == '', profile
    before = profile.copy()
    await handle_callback_no_target(event)
    assert profile == before, profile

    # Моделируем удаление записи после успешной выборки в той же сессии.
    for handler, expected, empty in (
        (handle_callback_reuse_first_row, {'uid': '42', 'city': 'Пермь'}, ''),
        (handle_callback_reuse_random_row, {'uid': '42', 'city': 'Пермь'}, ''),
        (handle_callback_reuse_scalar, '42', ''),
        (handle_callback_reuse_all_rows, [{'uid': '42', 'city': 'Пермь'}], []),
        (handle_callback_reuse_count, '1', '0'),
    ):
        await handler(event)
        assert profile['result'] == expected, (errors, profile)
        if isinstance(expected, dict):
            assert profile['result.city'] == profile['result.Город'] == 'Пермь'
        removed = rows.pop()
        await handler(event)
        assert profile['result'] == empty, (errors, profile)
        assert profile['result.city'] == profile['result.Город'] == profile['result.uid'] == ''
        assert profile['result_extra.city'] == 'другая переменная'
        assert user_data[2] == {'result.city': 'другой пользователь'}
        rows.append(removed)
    assert len(errors) == 2, errors

asyncio.run(run())
`;
  const python = existsSync('.venv/bin/python') ? '.venv/bin/python' : 'python';
  execFileSync(python, ['-X', 'utf8', '-'], { input: scenario, stdio: ['pipe', 'inherit', 'inherit'] });
});
