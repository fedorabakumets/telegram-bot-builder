/** @fileoverview Подстановка только явно переданных тестовых переменных без доступа к окружению процесса. */
import { sensitiveName } from '../../shared/api-collections/operation-credentials';

/** Тексты ошибок фиксированы и не включают содержимое запроса. */
const messages = {
  INVALID_HTTP_CONFIG: 'Проверьте адрес, заголовки, параметры и формат тела HTTP-запроса.',
  MISSING_TEST_VARIABLE: 'Заполните тестовые переменные, используемые в запросе.',
  BOT_TOKEN_REQUIRED: 'Для подстановки bot_token выберите токен этого проекта.',
  BOT_TOKEN_DESTINATION: 'Токен проекта можно подставить только в путь HTTPS-запроса к api.telegram.org.',
  BATCH_NOT_SUPPORTED: 'Тест одного запроса недоступен в пакетном режиме.',
};

/** Предсказуемая ошибка конфигурации для маршрута тестирования. */
export class HttpTestConfigError extends Error {
  /** Код ошибки для интерфейса и HTTP-обработчика. */
  readonly code: keyof typeof messages;
  /** Создаёт ошибку только из разрешённого публичного кода. */
  constructor(code: keyof typeof messages = 'INVALID_HTTP_CONFIG') {
    super(messages[code]);
    this.code = code;
  }
}

/** Синтаксис переменных конструктора, включая вложенные поля и отрицательные индексы. */
const variable = /\{([\p{L}\p{N}_]+(?:\.[\p{L}\p{N}_]+|\[-?\d+\])*)\}/gu;
const exact = new RegExp('^' + variable.source + '$', 'u');
/** Отделяет строковые литералы JSON от самостоятельных переменных вне кавычек. */
const jsonTokens = new RegExp('"(?:\\\\.|[^"\\\\])*"|' + variable.source, 'gu');
/** Проверяет собственное поле без доступа к прототипу тестовых переменных. */
const owns = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

/** Сериализует скалярное, вложенное или пустое значение как одно поле HTTP. */
export function wire(value: unknown): string {
  return value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value);
}

/**
 * Ограничивает подстановки переданным объектом и отмечает использованные чувствительные значения.
 * @param variables - Данные этой ручной проверки.
 * @param secrets - Значения для маскировки отражённого ответа.
 * @returns Функции подстановки текста и типизированной структуры JSON.
 */
export function httpTestBindings(variables: Record<string, unknown>, secrets: Set<string>) {
  let remaining = 512 * 1024;
  /** Находит переменную по полному имени либо пути исключительно по собственным полям. */
  function resolve(path: string, marker?: string): unknown {
    const tokenPath = path.toLowerCase();
    if (tokenPath === 'bot_token' || tokenPath.startsWith('bot_token.') || tokenPath.startsWith('bot_token[')) {
      if (tokenPath !== 'bot_token' || !marker) throw new HttpTestConfigError('BOT_TOKEN_DESTINATION');
      return marker;
    }
    let value: unknown = variables;
    const parts = owns(variables, path) ? [path] : path.match(/[^.\[\]]+|\[-?\d+\]/g) ?? [];
    for (const part of parts) {
      if (typeof value === 'string') {
        try { value = JSON.parse(value); } catch { throw new HttpTestConfigError('MISSING_TEST_VARIABLE'); }
      }
      let key = part;
      if (part.startsWith('[') && Array.isArray(value)) {
        const index = Number(part.slice(1, -1));
        key = String(index < 0 ? value.length + index : index);
      }
      if (value === null || typeof value !== 'object' || !owns(value, key)) throw new HttpTestConfigError('MISSING_TEST_VARIABLE');
      value = (value as Record<string, unknown>)[key];
    }
    const result = wire(value);
    remaining -= result.length;
    if (remaining < 0) throw new HttpTestConfigError();
    if (sensitiveName.test(path) && result) secrets.add(result);
    return value;
  }
  /** Подставляет данные как текст, не исполняя выражения или вложенные шаблоны пользователя. */
  function text(input: string, marker?: string) {
    return input.replace(variable, (_, path: string) => wire(resolve(path, marker)));
  }
  /** Разрешает переменные внутри валидного JSON по полям; одиночная ссылка сохраняет тип. */
  function expand(value: unknown, depth = 0): unknown {
    if (depth > 32) throw new HttpTestConfigError();
    if (typeof value === 'string') {
      const match = exact.exec(value);
      if (match) return resolve(match[1]);
      if (value.includes('{') && /^[\s]*[\[{]/.test(value)) {
        let nested: unknown;
        try { nested = JSON.parse(value); } catch { /* Обычное текстовое поле с фигурными скобками. */ }
        if (nested && typeof nested === 'object') return wire(expand(nested, depth + 1));
      }
      return text(value);
    }
    if (Array.isArray(value)) return value.map(item => expand(item, depth + 1));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([name, item]) => [text(name), expand(item, depth + 1)]));
    }
    return value;
  }
  /** Читает JSON и поддерживает исторические шаблоны с переменными без кавычек. */
  function json(raw: string): unknown {
    let parsed: unknown;
    try { parsed = JSON.parse(raw); }
    catch {
      try { parsed = JSON.parse(raw.replace(jsonTokens, (str, name) => typeof name === 'string' ? JSON.stringify(str) : str)); }
      catch { throw new HttpTestConfigError(); }
    }
    return expand(parsed);
  }
  /** Сохраняет авторские JSON-типы тела и экранирует подстановки внутри строк. */
  function jsonBody(raw: string): unknown {
    const expanded = raw.replace(jsonTokens, (part, name) => typeof name === 'string'
      ? JSON.stringify(resolve(name)) : JSON.stringify(text(JSON.parse(part))));
    try { return JSON.parse(expanded); } catch { throw new HttpTestConfigError(); }
  }
  return { text, json, jsonBody };
}

/** Подстановки одного запуска без обращения к сети и хранилищам. */
export type HttpTestBindings = ReturnType<typeof httpTestBindings>;
