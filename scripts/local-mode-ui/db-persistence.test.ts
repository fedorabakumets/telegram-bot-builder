/** @fileoverview Интеграционная проверка режима на временном неактивном боте только в локальной PostgreSQL. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

test('сохранение, сброс и конкурентное изменение режима в PostgreSQL', { timeout: 20000 }, async (t) => {
  const target = new URL(process.env.DATABASE_URL || 'postgresql://invalid');
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(target.hostname), 'Проверка разрешена только для локальной БД');
  const { db, pool, closeDbPool } = await import('../../server/database/db');
  const { botProjects, botTokens, botEnvVariables } = await import('../../shared/schema');
  const { and, eq } = await import('drizzle-orm');
  const { getRuntimeModeSettings, saveRuntimeMode, saveRuntimeModeSettings } = await import('../../server/bots/runtimeModeSettings');
  let projectId: number | undefined;
  const previousMode = process.env.BOT_POLLING_MODE;
  const previousSelection = process.env.BOT_ON_DEMAND_TOKEN_IDS;
  process.env.BOT_POLLING_MODE = 'direct';
  delete process.env.BOT_ON_DEMAND_TOKEN_IDS;
  try {
    await pool.query('SELECT 1');
    const [project] = await db.insert(botProjects).values({ name: `mode-integration-${randomUUID()}`, data: { nodes: [], connections: [] } }).returning({ id: botProjects.id });
    projectId = project.id;
    /** Старый бот без наследования начинает с серверной настройки. */
    const [token] = await db.insert(botTokens).values({ projectId, name: 'Неактивный интеграционный тест',
      token: `invalid-test-${randomUUID()}`, isActive: 0, autoRestart: 0, launchMode: 'polling',
      inheritSleepMode: false }).returning({ id: botTokens.id });
    const legacy = await getRuntimeModeSettings(token.id, projectId);
    assert.equal(legacy?.source, 'server');
    assert.equal(legacy?.mode, 'direct');
    /** Ограничение действует на уровне базы, даже если два писателя обходят сервис настроек. */
    await t.test('из двух одновременных записей одного ключа проходит только одна', async () => {
      const attempts = await Promise.allSettled(['first', 'second'].map(value =>
        pool.query('INSERT INTO bot_env_variables(token_id, key, value) VALUES ($1, $2, $3)', [token.id, 'MODE_RACE', value])));
      assert.equal(attempts.filter(result => result.status === 'fulfilled').length, 1);
      const rejected = attempts.find(result => result.status === 'rejected');
      assert.ok(rejected && rejected.status === 'rejected');
      assert.equal(rejected.reason.code, '23505');
      assert.equal(rejected.reason.constraint, 'idx_bot_env_variables_token_key');
    });
    const match = and(eq(botEnvVariables.tokenId, token.id), eq(botEnvVariables.key, 'BOT_POLLING_MODE'));
    for (const mode of ['direct', 'ondemand', 'process'] as const) {
      await saveRuntimeMode(token.id, mode, projectId);
      assert.equal((await getRuntimeModeSettings(token.id, projectId))?.mode, mode);
    }
    assert.equal(await getRuntimeModeSettings(token.id, projectId + 100000), null);
    await assert.rejects(db.insert(botEnvVariables).values({ tokenId: token.id, key: 'BOT_POLLING_MODE', value: 'ondemand' }));
    await saveRuntimeMode(token.id, 'process', projectId);
    assert.equal((await db.select().from(botEnvVariables).where(match)).length, 1);
    await assert.rejects(saveRuntimeMode(token.id, 'invalid', projectId));
    assert.equal((await getRuntimeModeSettings(token.id, projectId))?.mode, 'process');
    await saveRuntimeModeSettings(token.id, { mode: 'direct', launchMode: 'webhook', webhookBaseUrl: 'https://example.invalid' }, projectId);
    /** Только сон обработчика несовместим с вебхуком, отдельный процесс поддержан. */
    await assert.rejects(saveRuntimeMode(token.id, 'ondemand', projectId), /только через polling/);
    /** Чтение дополнительно возвращает флаги наследования и настройку сна проекта. */
    assert.deepEqual(await getRuntimeModeSettings(token.id, projectId), {
      mode: 'direct', source: 'bot', launchMode: 'webhook', requiresRestart: true,
      inheritLaunchMode: false, inheritSleepMode: false, projectSleepMode: null,
    });
    await saveRuntimeMode(token.id, 'process', projectId);
    const processSettings = await getRuntimeModeSettings(token.id, projectId);
    assert.equal(processSettings?.mode, 'process');
    assert.equal(processSettings?.launchMode, 'webhook');
    await saveRuntimeModeSettings(token.id, { launchMode: 'polling', resetMode: true }, projectId);
    assert.equal((await db.select().from(botEnvVariables).where(match)).length, 0);
    /** Явный сброс включает наследование проекта, в том числе при пустой настройке сна. */
    assert.deepEqual(await getRuntimeModeSettings(token.id, projectId), {
      mode: 'process', source: 'project', launchMode: 'polling', requiresRestart: true,
      inheritLaunchMode: false, inheritSleepMode: true, projectSleepMode: null,
    });
    for (let iteration = 0; iteration < 5; iteration++) {
      await saveRuntimeModeSettings(token.id, { launchMode: 'polling', mode: 'direct' }, projectId);
      const results = await Promise.allSettled([
        saveRuntimeModeSettings(token.id, { launchMode: 'webhook' }, projectId),
        saveRuntimeMode(token.id, 'ondemand', projectId),
      ]);
      assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
      const final = await getRuntimeModeSettings(token.id, projectId);
      /** Вторая транзакция должна увидеть несовместимость и не затереть результат первой. */
      const failed = results.find(result => result.status === 'rejected');
      assert.ok(failed && failed.status === 'rejected');
      assert.match(failed.reason.message, /только через polling/);
      assert.deepEqual([final?.launchMode, final?.mode], results[0].status === 'fulfilled'
        ? ['webhook', 'direct'] : ['polling', 'ondemand']);
    }
    const [unchanged] = await db.select({ isActive: botTokens.isActive, autoRestart: botTokens.autoRestart }).from(botTokens).where(eq(botTokens.id, token.id));
    assert.deepEqual(unchanged, { isActive: 0, autoRestart: 0 });
  } finally {
    if (projectId !== undefined) await db.delete(botProjects).where(eq(botProjects.id, projectId));
    if (previousMode === undefined) delete process.env.BOT_POLLING_MODE; else process.env.BOT_POLLING_MODE = previousMode;
    if (previousSelection === undefined) delete process.env.BOT_ON_DEMAND_TOKEN_IDS; else process.env.BOT_ON_DEMAND_TOKEN_IDS = previousSelection;
    closeDbPool();
  }
});
