/** @fileoverview Запускает серверные проверки в соответствующих раннерах без смешивания протоколов. */
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** Пользовательские маршруты проверяются отдельной конфигурацией с собственной БД. */
const files = execFileSync('git', ['ls-files', '-z', 'server', 'shared', 'scripts', 'tools', 'frontend'], { encoding: 'utf8' })
  .split('\0').filter(file => /\.(test|spec)\.[cm]?[jt]sx?$/.test(file) && !file.startsWith('server/routes/users/'));
const vitest = files.filter(file => /^import\b[^;]*?\bfrom\s*['"]vitest['"]/m.test(readFileSync(file, 'utf8')));
const node = files.filter(file => !vitest.includes(file));
const mode = process.argv[2] ?? 'all';
if (!['all', 'node', 'vitest'].includes(mode)) throw new Error('Неизвестная группа проверок');
/** Не даём случайному локальному запуску использовать рабочую базу из .env. */
for (const key of ['DATABASE_URL', 'LOCAL_DATABASE_TEST_URL', 'COLLECTIONS_TEST_DATABASE_URL',
  'AGENT_TEST_DATABASE_URL', 'ANALYTICS_TEST_DATABASE_URL', 'TEST_REDIS_URL', 'LOCAL_REDIS_TEST_URL']) {
  const url = new URL(process.env[key] ?? '');
  if (url.search || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
      (key.includes('DATABASE') && !/^\/(bc_goal_\w+|botcraft_test)$/.test(url.pathname))) {
    throw new Error('Нужны изолированные локальные сервисы для ' + key);
  }
}

/**
 * Передаёт код ошибки в CI, продолжая проверку остальных групп.
 * @param {string[]} args - Аргументы процесса Node.
 */
function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = 1;
}

console.log({ vitest: vitest.length, node: node.length });
if (mode !== 'vitest') {
  run(['--import', 'tsx', '--test', '--test-concurrency=2', ...node]);
}
if (mode !== 'node') {
  /** Для холодного запуска Python и аналитики используем штатные бюджеты их конфигураций. */
  const groups = [
    'server/runner/polling/integration.vitest.config.ts', 'server/runner/polling/shared.vitest.config.ts',
    'server/analytics/vitest.config.ts', 'server/routes/analytics/v2/vitest.config.ts',
  ];
  const { globSync } = await import('node:fs');
  const { tsImport } = await import('tsx/esm/api');
  const remaining = new Set(vitest);
  for (const config of groups) {
    const { default: settings } = await tsImport('../' + config, import.meta.url);
    const selected = globSync(settings.test.include).map(path => path.replaceAll('\\', '/')).filter(path => remaining.delete(path));
    if (!selected.length) throw new Error('Нет тестов для ' + config);
    run(['node_modules/vitest/vitest.mjs', 'run', '--config', config, '--maxWorkers=1', ...selected]);
  }
  run(['node_modules/vitest/vitest.mjs', 'run', '--config', 'vitest.backend.config.ts', ...remaining]);
}
