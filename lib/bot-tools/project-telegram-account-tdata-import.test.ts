/**
 * @fileoverview Импорт синтетической папки tdata и отказ от имён вне каталога.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, expect, it, vi } from 'vitest';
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
 * Создаёт обе синтетические папки одним процессом Python перед проверками импорта.
 * @returns Файлы для двух независимых запусков настоящего обработчика.
 */
async function fixtureFiles() {
  const folder = await mkdtemp(join(tmpdir(), 'tdata-node-fixture-'));
  const executable = process.env.PYTHON_PATH || (process.platform === 'win32' ? 'python' : 'python3');
  const code = [
    'import json,sys,base64,os',
    'from test_tdata_session import write_fixture',
    'req=json.load(sys.stdin)',
    'key=base64.b64decode(req["authKey"])',
    'write_fixture(os.path.join(req["directory"], "empty"), "", key)',
    'write_fixture(os.path.join(req["directory"], "protected"), "secret", key)',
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
      child.stdin.end(JSON.stringify({ directory: folder, authKey: authKey.toString('base64') }));
    });
    return await Promise.all(['empty', 'protected'].map(async name => {
      const directory = join(folder, name);
      return Promise.all((await readdir(directory)).map(async file => ({
        name: file, fileBase64: (await readFile(join(directory, file))).toString('base64'),
      })));
    }));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

/** Подготовка данных не входит во время выполнения самого импорта. */
let fixtures: Awaited<ReturnType<typeof fixtureFiles>>;
beforeAll(async () => { fixtures = await fixtureFiles(); });

it('импортирует tdata с публичными параметрами Desktop', async () => {
  const files = fixtures[0];
  const result = await readProjectTelegramSessionImport({
    kind: 'tdata', apiId: '1', apiHash: 'b'.repeat(32), passcode: '', files,
  });
  expect(result).toEqual({
    apiId: '2040', apiHash: desktopHash, sessionKind: 'tdata',
    sessionString: encodeTelegramSession(2, '149.154.167.51', 443, authKey),
  });
});

it('импортирует tdata с локальным паролем', async () => {
  const files = fixtures[1];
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
