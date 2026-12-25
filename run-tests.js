/**
 * @fileoverview Запуск тестов клиента, библиотеки, пользователей и фаз генератора.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createWriteStream, globSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { discover, matches, roots } from './scripts/test-suites.ts';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const args = process.argv.slice(2);

/**
 * Считывает обязательное значение переданного параметра.
 * @param {string} flag - Имя параметра
 * @returns {string | undefined} Значение при наличии параметра
 */
function option(flag) {
  const index = args.indexOf(flag);
  if (index < 0) return;
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error('Нет значения для ' + flag);
  return value;
}

const suite = option('--suite');
const pattern = option('--pattern');
const projects = Object.keys(roots);
const suites = [...projects, 'node', 'phases'];
if (suite && !suites.includes(suite)) throw new Error('Неизвестный набор ' + suite);

/**
 * Запускает процесс без оболочки и сохраняет сбой даже при успехе следующей группы.
 * @param {string[]} command - Параметры Node.js
 * @param {NodeJS.ProcessEnv} env - Окружение дочернего процесса
 * @returns {Promise<void>} Результат отражается в коде выхода и журнале
 */
async function execute(command, env = process.env) {
  const child = spawn(process.execPath, command, { stdio: ['inherit', 'pipe', 'pipe'], env });
  child.stdout.pipe(process.stdout, { end: false });
  child.stderr.pipe(process.stderr, { end: false });
  child.stdout.pipe(log, { end: false });
  child.stderr.pipe(log, { end: false });
  const [status] = await once(child, 'close');
  if (status !== 0) process.exitCode = 1;
}

/**
 * Делит отсортированные фазовые тесты между заданиями CI.
 * @returns {string[]} Файлы текущей части
 */
function phases() {
  const count = Number(process.env.PHASE_TEST_SHARDS || 1);
  const number = Number(process.env.PHASE_TEST_SHARD || 1);
  if (!Number.isInteger(count) || !Number.isInteger(number) || count < 1 || number < 1 || number > count) {
    throw new Error('Некорректные параметры разделения фазовых тестов');
  }
  return globSync('lib/tests/test-phase*.ts').map(file => file.replaceAll('\\', '/'))
    .filter(file => matches(file, args)).sort().filter((_, index) => index % count === number - 1);
}

const groups = Object.fromEntries(suites.map(key => [key, []]));
if (!suite || suite === 'phases') groups.phases = phases();
if (suite !== 'phases' && pattern !== 'test-phase') {
  for (const project of projects) {
    if (suite && suite !== project && suite !== 'node') continue;
    for (const { file, engine } of discover(project)) {
      const group = engine === 'node' ? 'node' : project;
      if ((!suite || suite === group) && matches(file, args)) groups[group].push(file);
    }
  }
}

if (!Object.values(groups).some(files => files.length)) throw new Error('Тесты не найдены');
if (!args.includes('--list')) mkdirSync('test-results', { recursive: true });
const log = args.includes('--list') ? null : createWriteStream('test-results/' + (suite || 'output') + '.txt');
for (const [group, files] of Object.entries(groups)) {
  if (!files.length) continue;
  console.log(group + ' — файлов ' + files.length);
  if (args.includes('--list')) {
    console.log(files.join('\n'));
    continue;
  }
  if (projects.includes(group)) {
    const vitest = fileURLToPath(new URL('./vitest.mjs', import.meta.resolve('vitest/package.json')));
    const config = group === 'users' ? ['--config', 'server/routes/users/vitest.config.ts'] : ['--project', group];
    await execute([vitest, 'run', ...config, '--maxWorkers=2'], {
      ...process.env, BOTCRAFT_TEST_ARGS: JSON.stringify(args),
    });
  } else {
    await execute(['--import', 'tsx', '--test', '--test-concurrency=1', '--test-timeout=300000', ...files]);
  }
}
log?.end();
