/**
 * @fileoverview Безопасные пути чтения и закрытый каталог выгрузки
 * @module lib/bot-tools/bot-tables-paths
 */

import fs from 'fs';
import os from 'os';
import path from 'path';

/** Предел размера читаемого файла */
export const MAX_TABLE_FILE_BYTES = 5 * 1024 * 1024;

/**
 * Разрешает чтение только из рабочего каталога или временной папки
 * @param userPath - Путь от вызывающего
 * @returns Абсолютный путь или ошибка
 */
export function resolveTableReadPath(userPath: string): string | { error: string } {
  if (!userPath || userPath.includes('\0')) return { error: 'Недопустимый путь' };
  const abs = path.resolve(userPath);
  let stat: fs.Stats;
  try {
    stat = fs.lstatSync(abs);
  } catch {
    return { error: 'Файл не найден' };
  }
  if (stat.isSymbolicLink()) return { error: 'Ссылки запрещены' };
  if (!stat.isFile()) return { error: 'Нужен обычный файл' };
  if (stat.size > MAX_TABLE_FILE_BYTES) return { error: 'Файл слишком большой' };
  try {
    const real = fs.realpathSync(abs);
    if (real !== abs) return { error: 'Ссылки запрещены' };
    const roots = [fs.realpathSync(process.cwd()), fs.realpathSync(os.tmpdir())];
    const allowed = roots.some((root) => real === root || real.startsWith(root + path.sep));
    if (!allowed) return { error: 'Путь вне рабочего каталога и временной папки' };
    return real;
  } catch {
    return { error: 'Не удалось проверить путь файла' };
  }
}

/**
 * Читает проверенный файл до сетевого запроса и сверяет открытый файл с путём.
 * @param userPath - Путь для импорта.
 * @returns Снимок файла либо ошибка без содержимого файла.
 */
export function readTableFile(userPath: string) {
  const resolved = resolveTableReadPath(userPath);
  if (typeof resolved !== 'string') return resolved;
  let fd: number | undefined;
  try {
    fd = fs.openSync(resolved, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0));
    const stat = fs.fstatSync(fd);
    const current = fs.lstatSync(resolved);
    if (!stat.isFile() || stat.dev !== current.dev || stat.ino !== current.ino ||
        current.isSymbolicLink() || fs.realpathSync(resolved) !== resolved) {
      return { error: 'Путь изменился во время чтения' };
    }
    if (stat.size > MAX_TABLE_FILE_BYTES) return { error: 'Файл слишком большой' };
    const bytes = Buffer.alloc(stat.size);
    let offset = 0;
    while (offset < stat.size) {
      const read = fs.readSync(fd, bytes, offset, stat.size - offset, offset);
      if (!read) return { error: 'Файл изменился во время чтения' };
      offset += read;
    }
    if (fs.fstatSync(fd).size !== bytes.length) return { error: 'Файл изменился во время чтения' };
    return { path: resolved, text: bytes.toString('utf8') };
  } catch {
    return { error: 'Не удалось прочитать файл таблицы' };
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

/**
 * Создаёт закрытый каталог для выгрузки
 * @returns Путь каталога
 */
export function createPrivateExportDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'botcraft-tables-'));
  fs.chmodSync(dir, 0o700);
  return dir;
}

/**
 * Записывает файл с правами только для владельца
 * @param dir - Закрытый каталог
 * @param fileName - Имя файла
 * @param content - Текст
 * @returns Полный путь
 */
export function writePrivateFile(dir: string, fileName: string, content: string): string {
  /** Закрытый каталог допускает запись только нового файла непосредственно внутри него. */
  if (!fileName || /[\\/:]/.test(fileName) || fileName === '.' || fileName === '..') {
    throw new Error('Недопустимое имя файла выгрузки');
  }
  const target = path.join(dir, fileName);
  fs.writeFileSync(target, content, { mode: 0o600, flag: 'wx' });
  return target;
}
