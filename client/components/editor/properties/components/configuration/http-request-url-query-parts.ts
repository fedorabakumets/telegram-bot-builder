/** @fileoverview Разбор URL и полей запроса с сохранением исходной записи и транспортного порядка. */
export interface UrlQueryPair {
  /** Раскодированное имя строки. */
  key: string;
  /** Значение для редактора. */
  value: string;
}
export interface Part extends UrlQueryPair {
  /** Точный фрагмент query, если пара относится к URL. */
  raw?: string;
  /** Исходное значение из старых JSON-форматов таблицы. */
  stored?: unknown;
}

/**
 * Разделяет URL по первому литеральному вопросительному знаку до фрагмента.
 * @param url - Полный, относительный или шаблонный адрес.
 * @returns Путь, отметка начала query, пары и фрагмент.
 */
export function dissect(url: string) {
  const hash = url.indexOf('#');
  const address = hash < 0 ? url : url.slice(0, hash);
  const question = address.indexOf('?');
  const query = question < 0 ? '' : address.slice(question + 1);
  const decode = (s: string) => new URLSearchParams('v=' + s).get('v')!;
  const parts: Part[] = query ? query.split('&').map(raw => {
    const equals = raw.indexOf('=');
    return { raw, key: decode(equals < 0 ? raw : raw.slice(0, equals)), value: equals < 0 ? '' : decode(raw.slice(equals + 1)) };
  }) : [];
  return { path: question < 0 ? address : address.slice(0, question), hash: hash < 0 ? '' : url.slice(hash), question, parts };
}

/**
 * Читает штатные пары и словарь старых проектов.
 * @param json - Поле параметров из настроек запроса.
 * @returns Пары либо undefined для динамического выражения и неизвестного формата.
 */
export function table(json: string): Part[] | undefined {
  if (!json) return [];
  try {
    const data = JSON.parse(json);
    if (!data || typeof data !== 'object') return;
    const rows = Array.isArray(data) ? data : Object.entries(data).map(([key, value]) => ({ key, value }));
    if (rows.some(row => !row || typeof row.key !== 'string')) return;
    return rows.map(({ key, value }) => ({ key, value: value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value), stored: value }));
  } catch { return undefined; }
}

/**
 * Экранирует компонент query, сохраняя читаемые буквы и выражения конструктора.
 * @param value - Имя или значение пары.
 * @returns Строка для отображения в адресе.
 */
function encode(value: string) {
  return value.split(/(\{[\p{L}\p{N}_]+(?:\.[\p{L}\p{N}_]+|\[-?\d+\])*\}|[\p{L}\p{M}\p{N}]+)/gu)
    .map((text, i) => i % 2 ? text : new URLSearchParams([['', text]]).toString().slice(1).replace(/%7E/g, '~').replace(/\*/g, '%2A')).join('');
}

/**
 * Сохраняет оригинальное написание неизменённых частей пары.
 * @param row - Обновлённая пара.
 * @param original - Та же пара до редактирования.
 * @returns Один фрагмент query.
 */
export function segment(row: UrlQueryPair, original?: Part) {
  if (original?.raw === undefined) return encode(row.key) + '=' + encode(row.value);
  const raw = original.raw;
  const equals = raw.indexOf('=');
  const key = row.key === original.key ? (equals < 0 ? raw : raw.slice(0, equals)) : encode(row.key);
  if (row.value === original.value) return key + (equals < 0 ? '' : raw.slice(equals));
  return key + '=' + encode(row.value);
}

/**
 * Собирает query перед исходным фрагментом с учётом явно набранного вопросительного знака.
 * @param url - Разобранный адрес.
 * @param segments - Фрагменты строки запроса в порядке отправки.
 * @returns Собранный URL.
 */
export function join(url: ReturnType<typeof dissect>, segments: string[]) {
  return url.path + (segments.length || (!url.parts.length && url.question >= 0) ? '?' + segments.join('&') : '') + url.hash;
}

/**
 * Воспроизводит порядок словаря генератора при повторе имени в сохранённой таблице.
 * @param rows - Исходные строки, включая черновики.
 * @returns Строки с непустыми уникальными именами и последним значением для каждого.
 */
export function effective(rows: Part[]) {
  return [...new Map(rows.filter(row => row.key).map(row => [row.key, row])).values()];
}

/**
 * Переносит префикс таблицы в URL при добавлении повторяющегося имени, сохраняя порядок отправки.
 * @param rows - Обновлённая таблица полей.
 * @param changedNames - Строки с новым именем, включая добавленные в форму.
 * @returns Дополнительные фрагменты адреса и поля, представимые исходным словарём.
 */
export function splitNewDuplicates(rows: Part[], changedNames: Set<Part>) {
  const keys = new Map<string, number>();
  for (const row of rows) keys.set(row.key, (keys.get(row.key) ?? 0) + 1);
  if (![...changedNames].some(p => p.key && keys.get(p.key)! > 1)) return { segments: [], rows };
  // Группа старых одноимённых строк даёт только последнее значение в позиции первого.
  const existing = new Map<string, Part[]>();
  const groups: Part[][] = [];
  for (const row of rows) {
    const previous = !changedNames.has(row) && row.key ? existing.get(row.key) : undefined;
    if (previous) { previous.push(row); continue; }
    const group = [row];
    groups.push(group);
    if (!changedNames.has(row)) existing.set(row.key, group);
  }
  const suffix = new Set<string>();
  let start = groups.length;
  while (start > 0) {
    const key = groups[start - 1][0].key;
    if (key && suffix.has(key)) break;
    suffix.add(key);
    start--;
  }
  const prefix = groups.slice(0, start).map(group => group[group.length - 1]);
  return { segments: prefix.filter(row => row.key).map(row => segment(row)),
    rows: [...prefix.filter(row => !row.key), ...groups.slice(start).flat()] };
}
