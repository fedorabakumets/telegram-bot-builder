/**
 * @fileoverview Импорт синтетической папки tdata и отказ от имён вне каталога.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { appPath } from '../../server/utils/app-root';
import { encodeTelegramSession } from '../../server/bots/project-telegram-accounts/session-format';
import { readProjectTelegramSessionImport } from '../../server/bots/project-telegram-accounts/session-import';

const calls = vi.hoisted(() => ({ count: 0 }));
vi.mock('node:child_process', async () => {
  const actual = await vi.importActual<typeof import('node:child_process')>('node:child_process');
  return {
    ...actual,
    spawn: (...args: Parameters<typeof actual.spawn>) => {
      calls.count += 1;
      return actual.spawn(...args);
    },
  };
});

const authKey = Buffer.alloc(256, 15);
const desktopHash = 'b18441a1ff607e10a989891a5462e627';

/**
 * Просит тестовый модуль Python записать папку и возвращает файлы для импорта.
 * @param passcode - Локальный пароль фикстуры.
 * @returns Элементы files для readProjectTelegramSessionImport.
 */
async function fixtureFiles(passcode: string) {
  const folder = await mkdtemp(join(tmpdir(), 'tdata-node-fixture-'));
  const executable = process.env.PYTHON_PATH || (process.platform === 'win32' ? 'python' : 'python3');
  const code = [
    'import json,sys,base64',
    'from test_tdata_session import write_fixture',
    'req=json.load(sys.stdin)',
    'write_fixture(req["directory"], req["passcode"], base64.b64decode(req["authKey"]))',
  ].join('; ');
  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(executable, ['-X', 'utf8', '-c', code], {
        cwd: appPath('server', 'python'), stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true,
      });
      let errorText = '';
      child.stderr.on('data', (chunk: Buffer) => { errorText += chunk.toString('utf8'); });
      child.once('error', reject);
      child.once('close', codeNumber => (codeNumber === 0 ? resolve() : reject(new Error(errorText || 'fixture'))));
      child.stdin.end(JSON.stringify({ directory: folder, passcode, authKey: authKey.toString('base64') }));
    });
    const files = [];
    for (const name of await readdir(folder)) {
      files.push({ name, fileBase64: (await readFile(join(folder, name))).toString('base64') });
    }
    return files;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

it('импортирует tdata с публичными параметрами Desktop', async () => {
  const files = await fixtureFiles('');
  const result = await readProjectTelegramSessionImport({
    kind: 'tdata', apiId: '1', apiHash: 'b'.repeat(32), passcode: '', files,
  });
  expect(result).toEqual({
    apiId: '2040', apiHash: desktopHash, sessionKind: 'tdata',
    sessionString: encodeTelegramSession(2, '149.154.167.51', 443, authKey),
  });
});

it('импортирует tdata с локальным паролем', async () => {
  const files = await fixtureFiles('secret');
  const result = await readProjectTelegramSessionImport({ kind: 'tdata', passcode: 'secret', files });
  expect(result.sessionKind).toBe('tdata');
  expect(result.sessionString).toBe(encodeTelegramSession(2, '149.154.167.51', 443, authKey));
});

it('отклоняет путь вне папки и лишний файл до запуска Python', async () => {
  const before = calls.count;
  const fileBase64 = Buffer.from('tdata').toString('base64');
  await expect(readProjectTelegramSessionImport({
    kind: 'tdata',
    files: [
      { name: '../key_datas', fileBase64 },
      { name: 'notes.txt', fileBase64 },
    ],
  })).rejects.toThrow('Выберите папку tdata Telegram Desktop.');
  expect(calls.count).toBe(before);
});
