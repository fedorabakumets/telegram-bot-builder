/** @fileoverview Сопоставление браузерного URL загрузки с историческими именами файлов в реестре. */
import { uploadKeyFromUrl } from '../../storage/uploads-storage';

/**
 * Сохраняет точный адрес и вариант с однократно декодированным именем.
 * @param url - Путь запроса без строки параметров.
 * @returns Допустимые варианты для одного запроса к реестру файлов.
 */
export function uploadUrlCandidates(url: string): string[] {
  if (!uploadKeyFromUrl(url)) return [];
  return [...new Set([url, decodeURIComponent(url)])];
}
