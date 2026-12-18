/**
 * @fileoverview Отбор key_datas и файлов сессии из папки Telegram Desktop.
 */
import { encodeTelegramUploadBase64 } from './telegram-session-upload';

/** Имя файла сессии: 16 шестнадцатеричных символов и суффикс безопасной записи s, 0 либо 1. */
const sessionFileName = /^[0-9A-Fa-f]{16}[s01]?$/;
/** Имена хранилищ стандартных аккаунтов Desktop: data и data#2…data#8, без суффикса безопасной записи. */
const desktopAccounts = new Set([
  'd877f783d5d3ef8c', 'a7fdf864fbc10b77', 'f8806dd0c461824f', 'c2b05980d9127787',
  '0ca814316818d8f6', '45d0fc5b5101406d', '93987688214f8e69', 'fec2f64a7e75eee7',
]);
/** Каталоги Desktop, которые не входят в сессию. */
const nestedDirs = new Set(['user_data', 'emoji', 'dumps']);
/** В выборе нет ключа сессии. */
const missingKey = 'В папке нет файла key_datas.';
/** В выборе есть кэш или слишком много файлов. */
const tooLarge = 'Папка tdata слишком большая. Нужны только key_datas и файлы сессии, без кэша.';

/** Файл для тела импорта tdata, без пути. */
export interface TdataUploadFile {
  /** Имя файла в нижнем регистре. */
  name: string;
  /** Содержимое в base64. */
  fileBase64: string;
}

/**
 * Возвращает сегменты короткого пути или одно имя файла.
 * @param file - Выбранный файл.
 * @returns Части webkitRelativePath.
 */
function pathParts(file: File): string[] {
  const relative = String(file.webkitRelativePath || '').replace(/\\/g, '/');
  const parts = relative.split('/').filter(Boolean);
  return parts.length ? parts : [file.name];
}

/**
 * Извлекает имя из относительного пути выбранного файла.
 * @param file - Файл из выбранной папки.
 * @returns Последний сегмент пути или имя файла.
 */
function sessionName(file: File): string {
  const parts = pathParts(file);
  return parts[parts.length - 1];
}

/**
 * Оставляет key_datas и файлы сессии не глубже папка/файл.
 * @param file - Выбранный файл.
 * @returns true, если файл можно отправить.
 */
function isSessionFile(file: File): boolean {
  const parts = pathParts(file);
  if (parts.length > 2) return false;
  if (parts.slice(0, -1).some(part => nestedDirs.has(part.toLowerCase()))) return false;
  const name = parts[parts.length - 1];
  return name === 'key_datas' || sessionFileName.test(name);
}

/**
 * Кодирует только файлы сессии из выбранной папки tdata.
 * @param list - Список выбора каталога.
 * @returns Имена и base64 без путей.
 */
export async function readTdataFolder(list: FileList | readonly File[]): Promise<TdataUploadFile[]> {
  const candidates = Array.from(list).filter(isSessionFile);
  /** Отсекает хешированные файлы кэша, сохраняя чтение старых архивов конструктора. */
  const isDesktopAccount = (file: File) => desktopAccounts.has(sessionName(file).toLowerCase().slice(0, 16));
  const canonical = candidates.some(isDesktopAccount);
  const chosen = canonical ? candidates.filter(file => sessionName(file) === 'key_datas' || isDesktopAccount(file)) : candidates;
  if (!chosen.some(file => sessionName(file) === 'key_datas')) throw new Error(missingKey);
  const total = chosen.reduce((sum, file) => sum + file.size, 0);
  if (chosen.length > 24 || chosen.some(file => file.size > 1024 * 1024) || total > 2 * 1024 * 1024) {
    throw new Error(tooLarge);
  }
  return Promise.all(chosen.map(async file => ({
    name: sessionName(file).toLowerCase(),
    fileBase64: encodeTelegramUploadBase64(new Uint8Array(await file.arrayBuffer())),
  })));
}
