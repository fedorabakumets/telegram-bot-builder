/** @fileoverview Проверка переносимых адресов и шаблонов путей API без обращения к сети. */
import { invalid } from './parser-tree';

/**
 * Проверяет управляющие символы, литеральные токены и простые имена переменных в шаблоне.
 * @param value - Сохраняемый адрес или путь.
 * @param pointer - Место описания без встроенных значений.
 */
export function checkUrlTemplate(value: string, pointer: string): void {
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    invalid('Некорректное процентное кодирование в адресе API.', pointer);
  }
  if (/[\u0000-\u001F\u007F\\]/u.test(decoded) || /\/bot\d+:[\w-]{15,}/i.test(decoded)) {
    invalid('Уберите токен и управляющие символы из адреса. Секреты передавайте через переменные.', pointer);
  }
  if (/[{}]/.test(value.replace(/\{[\p{L}\p{N}_.-]+\}/gu, ''))) {
    invalid('В фигурных скобках адреса укажите только имя переменной.', pointer);
  }
}

/**
 * Проверяет ключ пути перед использованием в диагностике, карточке или HTTP-ноде.
 * @param path - Ключ из раздела paths.
 */
export function checkOperationPath(path: string): void {
  if (!path.startsWith('/') || path.startsWith('//') || /[?#]/.test(path)) {
    invalid('Путь должен начинаться с / и содержать только шаблон пути.', '/paths');
  }
  checkUrlTemplate(path, '/paths');
}
