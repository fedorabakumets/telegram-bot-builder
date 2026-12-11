/** @fileoverview Модель полей пути HTTP-ноды и синхронизация привязки с ручным вводом адреса. */
import type { Node } from '@shared/schema';
import { httpPathParameters, renderHttpPath, splitHttpPathUrl, type HttpPathValue } from '@shared/http-request-path';
import { hasPathLiteral, readPathSlot, recoverCollectionPath } from './http-request-path-match';
import { isHttpTokenVariableName } from '@shared/http-path-token-variable';
import { readHttpPathTokenOutput } from '@shared/http-path-token-output';

/** Частичные данные, доступные в том числе у старых HTTP-нод. */
type PathData = Pick<Partial<Node['data']>, 'httpRequestUrl' | 'httpRequestPathTemplate' | 'httpRequestPathValues' | 'httpCollectionOperation' | 'httpRequestPathTokenVariable'>;

/**
 * Принимает сохранённую привязку только для пути, который она действительно формирует.
 * @param data - Настройки текущей ноды.
 * @returns Адрес, действующий шаблон, значения и признак подтверждённой привязки.
 */
function binding(data: PathData) {
  const url = splitHttpPathUrl(data.httpRequestUrl ?? '');
  const template = data.httpRequestPathTemplate;
  const values = data.httpRequestPathValues ?? [];
  if (template && renderHttpPath(template, values) === url.pathname) return { url, template, values, bound: true };
  if (template === undefined && !values.length && data.httpCollectionOperation) {
    const legacy = recoverCollectionPath(data.httpCollectionOperation.path, url.pathname);
    if (legacy) return { url, ...legacy, bound: true };
  }
  return { url, template: url.pathname, values: [], bound: false };
}

/**
 * Находит доступные поля в фактическом пути ручной или коллекционной ноды.
 * @param data - Настройки ноды.
 * @returns Пара для каждого имени в порядке объявления, с пустым значением до первого ввода.
 */
export function readHttpPathParameters(data: PathData): HttpPathValue[] {
  const { template, values } = binding(data);
  const current = new Map(values.map(pair => [pair.name, pair.value]));
  return httpPathParameters(template).map(name => ({ name, value: current.get(name) ?? '' }));
}

/**
 * Настраивает запись token, сохраняя исходный путь в том числе у старых коллекционных нод.
 * @param data - Настройки редактируемой HTTP-ноды.
 * @param name - Имя назначения без скобок или пустая строка для отключения.
 * @returns Изменение назначения без изменения значения поля или исполняемого URL.
 */
export function setHttpPathTokenVariable(data: PathData, name: string): Partial<Node['data']> {
  if (!name) return { httpRequestPathTokenVariable: '' };
  const { template, values } = binding(data);
  if (!isHttpTokenVariableName(name) || !httpPathParameters(template).includes('token')) return {};
  return { httpRequestPathTemplate: template, httpRequestPathValues: values, httpRequestPathTokenVariable: name };
}

/**
 * Меняет одно значение во всех местах исходного шаблона.
 * @param data - Настройки ноды.
 * @param name - Точное имя из пути.
 * @param value - Введённый текст или пустая строка для восстановления места подстановки.
 * @returns Атомарное обновление исполняемого URL и полей, нужных для повторного редактирования.
 */
export function editHttpPathParameter(data: PathData, name: string, value: string): Partial<Node['data']> {
  const { url, template, values } = binding(data);
  const names = httpPathParameters(template);
  if (!names.includes(name)) return {};
  const current = new Map(values.map(pair => [pair.name, pair.value]));
  current.set(name, value);
  const next = names.flatMap(key => current.get(key) ? [{ name: key, value: current.get(key)! }] : []);
  const discardOutput = data.httpRequestPathTokenVariable && !readHttpPathTokenOutput(data);
  return { httpRequestUrl: url.prefix + renderHttpPath(template, next) + url.suffix,
    ...(discardOutput && { httpRequestPathTokenVariable: '' }),
    httpRequestPathTemplate: template, httpRequestPathValues: next };
}

/**
 * Распознаёт прямую правку одного ранее введённого значения в том же маршруте.
 * @param state - Проверенный шаблон и значения прежнего URL.
 * @param pathname - Путь после ручного ввода.
 * @returns Обновлённые поля, если совпали статические части, повторения и точное кодирование.
 */
function matchValueEdit(state: ReturnType<typeof binding>, pathname: string, tokenOutput: boolean): HttpPathValue[] | undefined {
  const before = state.url.pathname.split('/'), after = pathname.split('/'), template = state.template.split('/');
  if (before.length !== after.length || template.length !== after.length) return;
  let edited: HttpPathValue | undefined;
  let anchored = false;
  for (let i = 0; i < template.length; i++) {
    anchored ||= hasPathLiteral(template[i]);
    if (before[i] === after[i]) continue;
    const slot = readPathSlot(template[i], after[i]);
    if (!slot || !(tokenOutput && slot.name === 'token') && !state.values.some(row => row.name === slot.name && row.value)) return;
    if (edited && (edited.name !== slot.name || edited.value !== slot.value)) return;
    anchored ||= slot.anchored;
    edited = { name: slot.name, value: slot.value };
  }
  const replacement = edited;
  if (!anchored || !replacement) return;
  const next = [...state.values.filter(pair => pair.name !== replacement.name), replacement];
  return renderHttpPath(state.template, next) === pathname ? next : undefined;
}

/**
 * Согласует метаданные с ручной заменой URL, не меняя введённый адрес.
 * @param data - Настройки до ввода адреса.
 * @param nextUrl - Новый исполняемый URL.
 * @returns Изменённые метаполя либо пустое обновление при сохранении привязки.
 */
export function reconcileHttpPathEdit(data: PathData, nextUrl: string): Partial<Node['data']> {
  const state = binding(data);
  if (!state.bound && !data.httpRequestPathTemplate && !data.httpRequestPathValues?.length && !data.httpRequestPathTokenVariable) return {};
  const next = splitHttpPathUrl(nextUrl);
  const output = readHttpPathTokenOutput(data);
  const keepOutput = !!output && next.prefix === state.url.prefix;
  const discardOutput = !!data.httpRequestPathTokenVariable && !keepOutput;
  const clearOutput = discardOutput ? { httpRequestPathTokenVariable: '' } : {};
  if (next.pathname === state.url.pathname && (state.bound || output)) return clearOutput;
  if (state.bound) {
    const values = matchValueEdit(state, next.pathname, keepOutput);
    if (values) return { ...clearOutput, ...(!data.httpRequestPathTemplate && { httpRequestPathTemplate: state.template }), httpRequestPathValues: values };
  }
  return { httpRequestPathTemplate: '', httpRequestPathValues: [],
    ...(data.httpRequestPathTokenVariable && { httpRequestPathTokenVariable: '' }) };
}
