/**
 * @fileoverview Проверка файлов tdata и запуск локального разборщика сессии.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ProjectTelegramSessionInput } from '../../database/project-telegram-account-secrets';
import { ProjectTelegramInputError, telegramInput } from './input';
import { runTdataParser } from './tdata-process';

const maxFileBytes = 1024 * 1024;
const folderMessage = 'Выберите папку tdata Telegram Desktop.';
const sizeMessage = 'Папка tdata слишком большая. Нужны только key_datas и файлы сессии, без кэша.';

/**
 * Проверяет локальный пароль: пустое значение означает, что пароля нет.
 * @param raw - Поле passcode.
 * @returns Пароль для разборщика.
 */
function readPasscode(raw: unknown): string {
  if (raw == null) return '';
  if (typeof raw !== 'string' || raw.length > 256) {
    throw new ProjectTelegramInputError('Локальный пароль Telegram Desktop не длиннее 256 символов.');
  }
  return raw;
}

/**
 * Декодирует Base64 так же строго, как импорт SQLite.
 * @param raw - Содержимое fileBase64.
 * @returns Байты файла.
 */
function decodeBase64(raw: unknown): Buffer {
  if (typeof raw !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) {
    throw new ProjectTelegramInputError(folderMessage);
  }
  if (raw.length > Math.ceil(maxFileBytes / 3) * 4) throw new ProjectTelegramInputError(sizeMessage);
  const bytes = Buffer.from(raw, 'base64');
  if (bytes.toString('base64') !== raw) throw new ProjectTelegramInputError(folderMessage);
  if (bytes.length > maxFileBytes) throw new ProjectTelegramInputError(sizeMessage);
  return bytes;
}

/**
 * Оставляет только key_datas и файлы сессии без путей.
 * @param raw - Массив files.
 * @returns Имена в нижнем регистре и байты.
 */
function readFiles(raw: unknown): Map<string, Buffer> {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 24) throw new ProjectTelegramInputError(folderMessage);
  const files = new Map<string, Buffer>();
  let total = 0;
  for (const item of raw) {
    const row = telegramInput(item);
    const name = typeof row.name === 'string' ? row.name : '';
    const stored = name.toLowerCase();
    if (!/^(?:key_datas|[0-9A-Fa-f]{16}[s01]?)$/.test(name) || files.has(stored)) {
      throw new ProjectTelegramInputError(folderMessage);
    }
    const bytes = decodeBase64(row.fileBase64);
    total += bytes.length;
    if (total > maxFileBytes * 2) throw new ProjectTelegramInputError(sizeMessage);
    files.set(stored, bytes);
  }
  if (!files.has('key_datas')) throw new ProjectTelegramInputError('В папке нет файла key_datas.');
  return files;
}

/**
 * Проверяет папку tdata и возвращает сессию с параметрами Desktop.
 * @param raw - Тело импорта.
 * @returns Секрет для записи сервером.
 */
export async function readTdataSessionImport(raw: unknown): Promise<ProjectTelegramSessionInput> {
  const body = telegramInput(raw);
  const passcode = readPasscode(body.passcode);
  const files = readFiles(body.files);
  const directory = await mkdtemp(join(tmpdir(), 'project-telegram-tdata-'));
  try {
    for (const [name, bytes] of files) await writeFile(join(directory, name), bytes, { mode: 0o600, flag: 'wx' });
    return await runTdataParser(directory, passcode);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
