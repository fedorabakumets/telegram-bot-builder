/** @fileoverview Сверка SQL-графика с общими правилами на временных таблицах. */
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import { aggregateTableData } from '../../shared/analytics/table-chart/aggregate';
import { loadChartSuggestions } from '../../server/database/bot-tables/load-chart-suggestions';
import { loadTableChart } from '../../server/database/bot-tables/load-table-chart';

/** Запуск требует явного флага, чтобы обычные тесты не подключались к базе. */
const enabled = process.env.TABLE_CHART_SQL === '1';
const rows = [
  { data: { '10': 'a', '13': '12abc' } }, { data: { '10': 'a', '13': '1e2' } },
  { data: { '10': 'b', '13': '3' } }, { data: { '10': '   ', '13': '.5' } }, { data: { '10': 'b', '13': '' } },
];

describe.skipIf(!enabled)('SQL графика таблицы', () => {
  it('совпадает с общими правилами и не читает чужую таблицу', async () => {
    dotenv.config({ quiet: true });
    /** Создание схемы допустимо только в локальном PostgreSQL, включая контейнер CI. */
    const connectionString = process.env.DATABASE_URL;
    const url = connectionString && new URL(connectionString);
    if (!url || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.searchParams.has('host')) {
      throw new Error('Для проверки графика требуется локальный PostgreSQL');
    }
    const pool = new Pool({ connectionString });
    const client = await pool.connect();
    try {
      /** Поднимаем функцию из реальной миграции в отдельной схеме до отката транзакции. */
      const migration = await readFile('migrations/0029_analytics_table_date.sql', 'utf8');
      const definition = migration.match(/CREATE OR REPLACE FUNCTION analytics_table_timestamp_v2\(value text\)[\s\S]*?END \$\$;/)?.[0];
      if (!definition) throw new Error('В миграции 0029 не найдена функция чтения дат');
      await client.query('BEGIN');
      const schema = 'chart_test_' + (await client.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
      await client.query(`CREATE SCHEMA ${schema}; SET LOCAL search_path TO ${schema}, pg_catalog`);
      await client.query(definition);
      await client.query(`CREATE TEMP TABLE bot_tables (id int, project_id int, name text) ON COMMIT DROP;
        CREATE TEMP TABLE bot_table_columns (id int, table_id int, name text, position int) ON COMMIT DROP;
        CREATE TEMP TABLE bot_table_rows (table_id int, data jsonb) ON COMMIT DROP`);
      await client.query(`INSERT INTO bot_tables VALUES (1,7,'content'),(2,8,'secret');
        INSERT INTO bot_table_columns VALUES (10,1,'key',0),(13,1,'amount',1),(12,2,'secret',0);
        INSERT INTO bot_table_rows VALUES (1,'{"10":"a","13":"12abc"}'),(1,'{"10":"a","13":"1e2"}'),(1,'{"10":"b","13":"3"}'),(1,'{"10":"   ","13":".5"}'),(1,'{"10":"b","13":""}'),(2,'{"12":"hidden"}')`);
      const chart = await loadTableChart(client, { projectId: 7, tableId: 1, xColumnId: 10, yColumnId: 13, aggregation: 'sum', limit: 50 });
      expect(chart.ok).toBe(true);
      if (chart.ok) expect(chart.payload.points).toEqual(aggregateTableData(rows, '10', '13', 'sum'));
      expect(await loadTableChart(client, { projectId: 7, tableId: 2, xColumnId: 12, yColumnId: 12, aggregation: 'count', limit: 50 })).toMatchObject({ ok: false, status: 404 });
      expect(await loadTableChart(client, { projectId: 7, tableId: 1, xColumnId: 12, yColumnId: 13, aggregation: 'count', limit: 50 })).toMatchObject({ ok: false, status: 400 });
      const suggestion = await loadChartSuggestions(client, 7, 1);
      expect(suggestion.ok).toBe(true);
      if (suggestion.ok) expect(suggestion.payload.reason.length).toBeGreaterThan(0);

      /** Включаем начало суток, исключаем правую границу и ошибочные даты. */
      await client.query(`INSERT INTO bot_table_columns VALUES (14,1,'date',2);
        UPDATE bot_table_rows SET data = data || jsonb_build_object('14',
          CASE data->>'13' WHEN '3' THEN '2026-10-01' WHEN '1e2' THEN '2026-10-02' ELSE '2026-09-31' END)
        WHERE table_id = 1`);
      const period = await loadTableChart(client, { projectId: 7, tableId: 1, xColumnId: 10, yColumnId: 13,
        aggregation: 'sum', limit: 50, dateColumnId: 14, from: '2026-10-01T00:00:00Z', to: '2026-10-02T00:00:00Z' });
      expect(period).toMatchObject({ ok: true, payload: { points: [{ label: 'b', value: 3 }] } });
    } finally { await client.query('ROLLBACK'); client.release(); await pool.end(); }
  });
});
