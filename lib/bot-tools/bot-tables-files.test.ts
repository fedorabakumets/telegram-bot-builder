/**
 * @fileoverview Запрет ссылок и чужих путей, превью импорта без сети
 * @module lib/bot-tools/bot-tables-files.test
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from './api-fetch.ts';
import { importProjectTables, importTableFile } from './bot-tables-files.ts';
import { MAX_TABLE_FILE_BYTES, resolveTableReadPath, writePrivateFile } from './bot-tables-paths.ts';

vi.mock('./api-fetch.ts', () => ({
  apiFetch: vi.fn(() => {
    throw new Error('сеть не должна вызываться');
  }),
  resolveMcpAgentToken: () => undefined,
}));

const directories: string[] = [];

/**
 * Создаёт отдельный каталог для проверки и регистрирует его для очистки.
 * @returns Канонический путь без системных ссылок на временную папку.
 */
function temporaryDirectory() {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'tables-test-'));
  directories.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of directories.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
  vi.clearAllMocks();
});

describe('файлы таблиц', () => {
  it('читает файл из временной папки и отклоняет ссылку', () => {
    const dir = temporaryDirectory();
    const file = path.join(dir, 'rows.csv');
    fs.writeFileSync(file, 'a\n1\n');
    expect(resolveTableReadPath(file)).toBe(fs.realpathSync(file));
    const link = path.join(dir, 'link.csv');
    /** На Windows создание файловой ссылки требует привилегии, точка соединения проверяется тем же lstat. */
    if (process.platform === 'win32') fs.symlinkSync(temporaryDirectory(), link, 'junction');
    else fs.symlinkSync(file, link, 'file');
    expect(resolveTableReadPath(link)).toEqual({ error: 'Ссылки запрещены' });
  });

  it('не открывает файл вне рабочего и временного каталога', () => {
    const outside = fs.realpathSync(process.platform === 'win32'
      ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'drivers', 'etc', 'hosts')
      : '/etc/hosts');
    const resolved = resolveTableReadPath(outside);
    expect(resolved).toEqual({ error: 'Путь вне рабочего каталога и временной папки' });
  });

  it('показывает превью замены и не вызывает API без confirm', async () => {
    const dir = temporaryDirectory();
    const file = path.join(dir, 'all.json');
    fs.writeFileSync(file, JSON.stringify({
      version: 1,
      tables: [{ name: 'Товары', columns: ['имя'], rows: [['хлеб']] }],
    }));
    const preview = await importProjectTables(1, file, 'replace', false);
    expect(apiFetch).not.toHaveBeenCalled();
    expect(preview).toMatchObject({ needs_confirm: true, preview: [{ name: 'Товары', rows: 1 }] });
  });

  it('отклоняет путь через ссылку на родительский каталог', () => {
    const source = temporaryDirectory();
    fs.writeFileSync(path.join(source, 'rows.csv'), 'a\n1');
    const link = path.join(temporaryDirectory(), 'redirect');
    fs.symlinkSync(source, link, process.platform === 'win32' ? 'junction' : 'dir');
    expect(resolveTableReadPath(path.join(link, 'rows.csv'))).toEqual({ error: 'Ссылки запрещены' });
  });

  it('отклоняет отсутствующий, некорректный и чрезмерно большой файл до обращения к API', async () => {
    const dir = temporaryDirectory();
    const file = path.join(dir, 'rows.csv');
    expect(resolveTableReadPath(file)).toEqual({ error: 'Файл не найден' });
    expect(resolveTableReadPath('')).toEqual({ error: 'Недопустимый путь' });
    expect(resolveTableReadPath(dir)).toEqual({ error: 'Нужен обычный файл' });
    fs.writeFileSync(file, '');
    fs.truncateSync(file, MAX_TABLE_FILE_BYTES + 1);
    expect(await importTableFile(1, 2, file, 'append', false)).toEqual({ error: 'Файл слишком большой' });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('использует проверенный снимок файла, если файл удалён при получении схемы', async () => {
    const file = path.join(temporaryDirectory(), 'rows.csv');
    fs.writeFileSync(file, 'a\n1\n');
    vi.mocked(apiFetch).mockImplementationOnce(async () => {
      fs.unlinkSync(file);
      return Response.json({ columns: [{ id: 8, name: 'a', position: 0 }] });
    }).mockResolvedValueOnce(Response.json([{ id: 8, name: 'a', position: 0 }]))
      .mockResolvedValueOnce(Response.json({ ok: true }));
    expect(await importTableFile(1, 2, file, 'append', false)).toEqual({ ok: true, rows: 1 });
    expect(apiFetch).toHaveBeenCalledTimes(3);
    expect(JSON.parse(String(vi.mocked(apiFetch).mock.calls[2][1]?.body)).rows).toEqual([{ '8': '1' }]);
  });

  it('отклоняет повторную запись и выход за пределы каталога выгрузки', () => {
    const dir = temporaryDirectory();
    const file = writePrivateFile(dir, 'rows.csv', 'первая выгрузка');
    expect(() => writePrivateFile(dir, 'rows.csv', 'вторая выгрузка')).toThrow();
    expect(fs.readFileSync(file, 'utf8')).toBe('первая выгрузка');
    expect(() => writePrivateFile(dir, '../rows.csv', 'другая')).toThrow();
  });
});
