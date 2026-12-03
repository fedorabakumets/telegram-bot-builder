/** @fileoverview Общие правила разбора и подстановки параметров пути HTTP-запроса. */

/** Значение именованного параметра до кодирования в один сегмент пути. */
export interface HttpPathValue {
  /** Имя из исходного шаблона адреса. */
  name: string;
  /** Введённый текст, который может содержать переменные бота. */
  value: string;
}

/** Участок исполняемого пути, с происхождением для безопасной подстановки переменных. */
export interface HttpPathPart {
  /** Буквальный фрагмент пути или выражение конструктора. */
  text: string;
  /** Нужно подставить переменную и экранировать полученное значение в одном сегменте. */
  variable: boolean;
  /** Фрагмент происходит из значения, явно введённого в поле параметра пути. */
  bound?: true;
}

/** Имена OpenAPI с точками и дефисами, а также обращения к элементам массивов конструктора. */
const parameter = /\{([\p{L}\p{N}_.-]+(?:\[-?\d+\][\p{L}\p{N}_.-]*)*)\}/gu;
/** Синтаксис переменной, которую генератор может подставить в значение параметра. */
const variable = /(\{[\p{L}\p{N}_]+(?:\.[\p{L}\p{N}_]+|\[-?\d+\])*\})/gu;

/**
 * Отделяет исходный путь, сохраняя переменные и точное написание адреса.
 * @param url - Полный, сетевой или относительный адрес.
 * @returns Часть перед путём, сам путь и строка запроса вместе с фрагментом.
 */
export function splitHttpPathUrl(url: string) {
  const end = url.search(/[?#]/);
  const before = end < 0 ? url : url.slice(0, end);
  const prefix = /^(?:[a-z][a-z\d+.-]*:)?\/\/[^/]*/i.exec(before)?.[0] ?? '';
  return { prefix, pathname: before.slice(prefix.length), suffix: end < 0 ? '' : url.slice(end) };
}

/**
 * Возвращает неповторяющиеся имена параметров в порядке объявления в пути.
 * @param template - Исходный путь.
 * @returns Имена полей формы.
 */
export function httpPathParameters(template: string) {
  return [...new Set(Array.from(template.matchAll(parameter), match => match[1]))];
}

/**
 * Различает точный текст ссылок на переменные и текстовые фрагменты введённого значения.
 * @param value - Значение из поля параметра пути.
 * @returns Части в исходном порядке.
 */
function httpPathValueParts(value: string) {
  return value.split(variable).map((text, index) => ({ text, variable: index % 2 === 1 })).filter(part => part.text);
}

/**
 * Экранирует буквальный фрагмент для одного сегмента пути, сохраняя разрешённое двоеточие.
 * @param value - Текстовая часть исходного значения.
 * @returns Текст для пути без добавления новых сегментов, query или фрагмента.
 */
function encodeLiteral(value: string) {
  return new URLSearchParams([['', value]]).toString().slice(1).replace(/\+/g, '%20').replace(/%3A/g, ':').replace(/%7E/g, '~');
}

/**
 * Помечает для генератора только ссылки из явно введённых значений параметров.
 * @param template - Исходный путь ноды.
 * @param values - Введённые параметры.
 * @returns Готовые части пути, включая экранированный текст и ссылки из привязанных полей.
 */
export function renderHttpPathParts(template: string, values: readonly HttpPathValue[]) {
  const entries = new Map(values.map(pair => [pair.name, pair.value]));
  const parts: HttpPathPart[] = [];
  let start = 0;
  for (const match of template.matchAll(parameter)) {
    const value = entries.get(match[1]);
    if (!value) continue;
    const at = match.index!;
    if (at > start) parts.push({ text: template.slice(start, at), variable: false });
    for (const part of httpPathValueParts(value)) {
      parts.push({ text: part.variable ? part.text : encodeLiteral(part.text), variable: part.variable, bound: true });
    }
    start = at + match[0].length;
  }
  if (start < template.length) parts.push({ text: template.slice(start), variable: false });
  return parts;
}

/**
 * Строит исполняемый путь из исходного шаблона и явных непустых значений.
 * @param template - Исходный путь.
 * @param values - Пары имени и значения из полей формы.
 * @returns Путь со значениями и исходными обозначениями незаполненных параметров.
 */
export function renderHttpPath(template: string, values: readonly HttpPathValue[]) {
  return renderHttpPathParts(template, values).map(part => part.text).join('');
}
