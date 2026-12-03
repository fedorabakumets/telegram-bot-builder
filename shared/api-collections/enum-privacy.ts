/** @fileoverview Проверка имён и значений перед показом публичных перечислений OpenAPI. */
import { sensitiveName } from './operation-credentials';

/**
 * Распознаёт названия секретов и персональных идентификаторов, значения которых не нужны в списке вариантов.
 * @param name - Имя HTTP-параметра или свойства.
 * @returns Нужно ли исключить его перечисление.
 */
export function privateEnumName(name: string): boolean {
  const compact = name.normalize('NFKC').replace(/[\s_.-]/gu, '').toLowerCase();
  return sensitiveName.test(compact) || /^(?:auth|bearer|cookie|setcookie|jwt|pwd|pass|pin|otp|session(?:id)?|privatekey|accesskey|publickey)$/.test(compact) ||
    /(?:chatid|userid|customerid|accountid|email|phone(?:number)?|idtag)$|парол|секрет|токен|телефон|почт|паспорт|снилс/u.test(compact);
}

/**
 * Выявляет явные учётные данные среди опубликованных литералов.
 * @param value - Литеральное значение из схемы.
 * @returns Может ли значение содержать секрет вместо общедоступного варианта.
 */
export function privateEnumString(value: string): boolean {
  if (/(?:\bbearer\s+\S|\b\d{5,}:[\w-]{15,}|\b(?:sk[-_]|gh[pousr]_|github_pat_|xox[baprs]-|AKIA)[\w-]{8,}|\beyJ[\w-]+\.[\w-]+\.|-----BEGIN [\w ]*PRIVATE KEY|https?:\/\/[^:/?#@\s]*:[^/?#@\s]*@|[?&](?:token|key|password|signature)=)/iu.test(value)) return true;
  const basic = /\bbasic\s+([a-z0-9+/]+={0,2})/iu.exec(value);
  if (!basic) return false;
  try { return atob(basic[1]).includes(':'); } catch { return false; }
}
