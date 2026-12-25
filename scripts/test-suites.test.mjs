/** @fileoverview Проверка изоляции раннеров и полного покрытия файлов тестов. */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { globSync } from 'node:fs';
import { test } from 'node:test';
import { matches, runner } from './test-suites.ts';

test('различает импорты, глобальные проверки и самостоятельные сценарии', () => {
  assert.equal(runner("import { test } from 'node:test'"), 'node');
  assert.equal(runner("import assert from 'node:assert/strict'; assert.ok(true)"), 'node');
  assert.equal(runner('function test(label, fn) { fn() }'), 'node');
  assert.equal(runner("describe('набор', () => {})"), 'vitest');
  assert.equal(runner("import 'vitest'"), 'vitest');
  assert.throws(() => runner("import 'node:test'; import 'vitest'"), /смешивать/);
});

test('фильтры совместимы с путями Windows и POSIX', () => {
  assert.ok(matches('lib/tests/a.test.ts', ['--pattern', 'lib\\tests\\a']));
  assert.ok(matches('client/dialog.test.tsx', ['./client/dialog.test.tsx']));
  assert.ok(matches('lib/templates/a.test.ts', ['--templates']));
  assert.ok(matches('client/dialog.integration.test.tsx', ['--integration']));
  assert.ok(!matches('client/dialog.integration.test.tsx', ['--unit']));
});

test('каждый файл клиента, библиотеки, пользователей и фаз запускается ровно один раз', () => {
  const files = execFileSync(process.execPath, ['run-tests.js', '--list'], { encoding: 'utf8' })
    .split(/\r?\n/).filter(line => line.includes('/'));
  const all = globSync(['{client,lib,server/routes/users}/**/*.{test,spec}.?(c|m)[jt]s?(x)', 'lib/tests/test-phase*.ts'],
    { exclude: ['**/node_modules/**'] });
  assert.equal(new Set(files).size, files.length);
  assert.deepEqual(files.sort(), all.map(path => path.replaceAll('\\', '/')).sort());
});

test('пустая выборка возвращает ненулевой код', () => {
  const child = spawnSync(process.execPath, ['run-tests.js', '--suite', 'users', '--pattern', 'no-such-test-100001', '--list']);
  assert.equal(child.status, 1);
  assert.match(child.stderr.toString(), /Тесты не найдены/);
});
