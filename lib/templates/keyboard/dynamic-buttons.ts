/**
 * @fileoverview Общие типы и нормализация динамических инлайн-кнопок.
 * @module templates/keyboard/dynamic-buttons
 */

import { normalizeKeyboardColumns } from '../../../shared/keyboard-layout-limits';
import { dynamicButtonAfterClickSchema, type DynamicButtonAfterClick } from '../../../shared/schema/tables/dynamic-button-after-click';

/** Режим выбора оформления динамической кнопки. */
export type DynamicButtonsStyleMode = 'field' | 'template' | 'none';

/** Настройки динамических Inline кнопок с рядами до восьми элементов. */
export interface DynamicButtonsConfig {
  /** Переменная с исходным массивом или ответом API. */
  sourceVariable: string;
  /** Путь к массиву в исходной переменной. */
  arrayPath: string;
  /** Шаблон текста кнопки. */
  textTemplate: string;
  /** Шаблон данных обратного вызова. */
  callbackTemplate: string;
  /** Поведение после нажатия динамической кнопки. По умолчанию клавиатура остаётся. */
  afterClick?: DynamicButtonAfterClick;
  /** Способ определения стиля кнопки. */
  styleMode: DynamicButtonsStyleMode;
  /** Имя поля со стилем кнопки. */
  styleField: string;
  /** Шаблон стиля кнопки. */
  styleTemplate: string;
  /** Число Inline кнопок в ряду, от одной до восьми. */
  columns: number;
}

const DEFAULT_DYNAMIC_BUTTONS_CONFIG: DynamicButtonsConfig = {
  sourceVariable: '',
  arrayPath: '',
  textTemplate: '',
  callbackTemplate: '',
  styleMode: 'none',
  styleField: '',
  styleTemplate: '',
  columns: 2,
};

/**
 * Приводит непустое строковое поле к сохранённому значению.
 * @param value - Исходное значение поля.
 * @returns Строка без краевых пробелов или пустая строка.
 */
function toNonEmptyString(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

/**
 * Выбирает поддерживаемый способ оформления.
 * @param value - Сохранённое значение режима.
 * @returns Режим оформления или отсутствие оформления.
 */
function toStyleMode(value: unknown): DynamicButtonsStyleMode {
  return value === 'field' || value === 'template' || value === 'none' ? value : 'none';
}

/**
 * Нормализует настройки динамических Inline кнопок и прежние названия полей.
 * @param value - Сохранённые настройки кнопок.
 * @returns Настройки с шириной до восьми или null при отсутствии настроек.
 */
export function normalizeDynamicButtonsConfig(value: unknown): DynamicButtonsConfig | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const config = value as Record<string, unknown>;
  const normalized: DynamicButtonsConfig = {
    sourceVariable: toNonEmptyString(config.sourceVariable ?? config.variable),
    arrayPath: toNonEmptyString(config.arrayPath ?? config.arrayField),
    textTemplate: toNonEmptyString(config.textTemplate ?? config.textField),
    callbackTemplate: toNonEmptyString(config.callbackTemplate ?? config.callbackField),
    afterClick: dynamicButtonAfterClickSchema.parse(config.afterClick ?? 'keep'),
    styleMode: toStyleMode(config.styleMode),
    styleField: toNonEmptyString(config.styleField),
    styleTemplate: toNonEmptyString(config.styleTemplate),
    columns: normalizeKeyboardColumns(config.columns),
  };

  if (
    !normalized.sourceVariable &&
    !normalized.arrayPath &&
    !normalized.textTemplate &&
    !normalized.callbackTemplate &&
    !normalized.styleField &&
    !normalized.styleTemplate &&
    normalized.styleMode === 'none' &&
    normalized.columns === DEFAULT_DYNAMIC_BUTTONS_CONFIG.columns
  ) {
    return null;
  }

  return normalized;
}

/**
 * Проверяет наличие заполненных настроек динамических кнопок.
 * @param value - Сохранённые настройки.
 * @returns Признак наличия настроек.
 */
export function hasDynamicButtonsConfig(value: unknown): value is DynamicButtonsConfig {
  return normalizeDynamicButtonsConfig(value) !== null;
}

/**
 * Определяет необходимость генерации динамической Inline клавиатуры.
 * @param params - Настройки узла.
 * @returns Признак включённой динамической клавиатуры.
 */
export function shouldUseDynamicButtons(
  params: { enableDynamicButtons?: boolean; dynamicButtons?: unknown; keyboardType?: string } | null | undefined
): boolean {
  if (!params?.enableDynamicButtons) {
    return false;
  }
  if (params.keyboardType && params.keyboardType !== 'inline') {
    return true;
  }
  return hasDynamicButtonsConfig(params.dynamicButtons);
}

