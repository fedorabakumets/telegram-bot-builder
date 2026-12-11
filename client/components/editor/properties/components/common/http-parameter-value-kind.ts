/** @fileoverview Подбор контрола для строкового HTTP-параметра и проверка структуры JSON. */
import type { OperationEnumValue } from '@shared/api-collections/types';

/** Поля одного элемента списка значений. */
export interface HttpValueChoice {
  /** Буквальная строка, передаваемая штатным HTTP-запросом. */
  value: string;
  /** Название элемента, видимое в списке. */
  label: string;
}

/**
 * Выбирает специализированный контрол только для однозначного типа или его nullable-варианта.
 * @param type - Тип параметра из справки API.
 * @returns Основной тип и возможность ввода JSON null.
 */
export function httpValueKind(type?: string) {
  const members = (type ?? '').split('|').map(member => member.trim());
  const types = members.filter(member => member !== 'null');
  return { kind: types.length === 1 ? types[0] : 'unknown', nullable: members.includes('null') };
}

/**
 * Создаёт варианты выбора. Для query и header эквивалентные строковые представления совпадают.
 * @param kind - Тип контрола.
 * @param nullable - Разрешает ли схема null.
 * @param values - Объявленные варианты OpenAPI.
 * @returns Упорядоченный список или undefined для свободного ввода.
 */
export function httpValueChoices(kind: string, nullable: boolean, values?: readonly OperationEnumValue[]): HttpValueChoice[] | undefined {
  const items = values?.length ? values : kind === 'boolean' ? nullable ? [true, false, null] : [true, false] : undefined;
  if (!items) return undefined;
  return [...new Set(items.map(String))].map(value => ({
    value,
    label: kind === 'boolean' && value === 'true' ? 'Да' : kind === 'boolean' && value === 'false' ? 'Нет' : value || 'Пустая строка',
  }));
}

/**
 * Проверяет, сможет ли браузер показать ранее сохранённую строку в числовом поле.
 * @param text - Значение из настроек запроса.
 * @returns Можно ли отобразить значение без потери текста.
 */
export function fitsNumberInput(text: string): boolean {
  return text === '' || (/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text) && Number.isFinite(Number(text)));
}

/**
 * Находит дробь в числовой строке без округления длинных значений и с учётом десятичной экспоненты.
 * @param value - Строка из числового поля.
 * @returns Пояснение для дробного значения integer или undefined для целого, пустого или шаблонного ввода.
 */
export function integerValueIssue(value: string): string | undefined {
  if (!value || !fitsNumberInput(value)) return undefined;
  const [mantissa, exponent = '0'] = value.replace(/^-/, '').toLowerCase().split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  const digits = whole + fraction;
  let end = digits.length;
  while (end && digits[end - 1] === '0') end--;
  if (end && Number(exponent) < fraction.length - (digits.length - end)) return 'Введите целое число.';
  return undefined;
}

/** Целое значение параметра может прийти из переменной или вложенного пути сценария. */
const variable = /^\{[\p{L}\p{N}_.\[\]-]+\}$/u;
/** Строковые литералы пропускаются целиком при проверке шаблонов внутри массива или объекта. */
const jsonStringsOrVariables = /"(?:\\.|[^"\\])*"|\{[\p{L}\p{N}_.\[\]-]+\}/gu;

/**
 * Даёт подсказку по синтаксису и верхнему типу JSON, сохраняя введённый текст и шаблоны пользователя.
 * @param value - Исходная строка параметра.
 * @param kind - Требуемый тип верхнего уровня.
 * @param nullable - Разрешено ли отдельное значение null.
 * @returns Сообщение о проблеме либо undefined для корректного, незаполненного или динамического значения.
 */
export function jsonValueIssue(value: string, kind: string, nullable: boolean): string | undefined {
  const input = value.trim();
  if (!input || variable.test(input)) return undefined;
  try {
    const parsed: unknown = JSON.parse(input.replace(jsonStringsOrVariables, token => token.startsWith('"') ? token : 'null'));
    if (parsed === null && nullable) return undefined;
    if (kind === 'array') return Array.isArray(parsed) ? undefined : 'Ожидается массив JSON в квадратных скобках.';
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? undefined : 'Ожидается объект JSON в фигурных скобках.';
  } catch {
    return 'Проверьте синтаксис JSON.';
  }
}
