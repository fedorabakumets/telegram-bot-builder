/**
 * @fileoverview Zod схема для валидации параметров клавиатуры
 * @module templates/keyboard/keyboard.schema
 */

import { z } from 'zod';
import { dynamicButtonAfterClickSchema } from '../../../shared/schema/tables/dynamic-button-after-click';
import { MAX_INLINE_KEYBOARD_COLUMNS, MAX_KEYBOARD_COLUMNS, normalizeKeyboardColumns } from '../../../shared/keyboard-layout-limits';

export const dynamicButtonsParamsSchema = z.preprocess((value) => {
  if (!value || typeof value !== 'object') {
    return value;
  }

  const config = value as Record<string, unknown>;
  return {
    ...config,
    columns: normalizeKeyboardColumns(config.columns),
    sourceVariable: typeof config.sourceVariable === 'string' ? config.sourceVariable : config.variable,
    arrayPath: typeof config.arrayPath === 'string' ? config.arrayPath : config.arrayField,
    textTemplate: typeof config.textTemplate === 'string' ? config.textTemplate : config.textField,
    callbackTemplate: typeof config.callbackTemplate === 'string' ? config.callbackTemplate : config.callbackField,
  };
}, z.object({
  /** Имя переменной с HTTP-ответом */
  sourceVariable: z.string().default(''),
  /** Путь к массиву внутри ответа */
  arrayPath: z.string().default(''),
  /** Шаблон текста кнопки */
  textTemplate: z.string().default(''),
  /** Шаблон callback_data */
  callbackTemplate: z.string().default(''),
  /** По умолчанию сохраняем клавиатуру после нажатия динамической кнопки. */
  afterClick: dynamicButtonAfterClickSchema.default('keep'),
  /** Режим генерации стиля */
  styleMode: z.enum(['field', 'template', 'none']).default('none'),
  /** Поле стиля в элементе массива */
  styleField: z.string().default(''),
  /** Шаблон стиля */
  styleTemplate: z.string().default(''),
  /** Число динамических Inline кнопок в ряду, от одной до восьми. */
  columns: z.number().min(1).max(MAX_INLINE_KEYBOARD_COLUMNS).default(2),
}).passthrough());

/** Схема для валидации параметров клавиатуры */
export const keyboardParamsSchema = z.object({
  // --- Тип и кнопки ---
  /** Тип клавиатуры */
  keyboardType: z.enum(['inline', 'reply', 'none']).optional().default('none'),
  /** Включить генерацию динамической inline-клавиатуры */
  enableDynamicButtons: z.boolean().optional().default(false),
  /** Конфигурация динамической inline-клавиатуры */
  dynamicButtons: dynamicButtonsParamsSchema.optional(),
  /** Кнопки */
  buttons: z.array(z.object({
    id: z.string(),
    text: z.string(),
    action: z.string(),
    target: z.string().optional(),
    url: z.string().optional(),
    requestContact: z.boolean().optional(),
    requestLocation: z.boolean().optional(),
    /** Пользовательский callback_data */
    customCallbackData: z.string().optional(),
    /** Текст для копирования в буфер обмена (только для copy_text) */
    copyText: z.string().optional(),
    /** URL для Telegram Mini App (только для web_app, требует HTTPS) */
    webAppUrl: z.string().optional(),
    /** Визуальный стиль кнопки (Bot API 9.4); легаси `default` → без стиля */
    style: z.preprocess(
      (value) => (value === 'default' || value === '' || value === null ? undefined : value),
      z.enum(['primary', 'success', 'danger']).optional(),
    ),
    /** Предложенное имя для создаваемого управляемого бота (Bot API 9.6) */
    suggestedBotName: z.string().optional(),
    /** Предложенный username для создаваемого управляемого бота (Bot API 9.6) */
    suggestedBotUsername: z.string().optional(),
    /**
     * Группа радиовыбора для selection при multi-select
     * (одинаковое значение = один выбор, префиксы 🔘/⚪️)
     */
    selectionGroup: z.string().optional(),
    /** Короткий ID кнопки (pre-computed) */
    shortButtonId: z.string().optional(),
  })).default([]),
  /** Раскладка клавиатуры */
  keyboardLayout: z.object({
    rows: z.array(z.object({ buttonIds: z.array(z.string()) })),
    /** Число кнопок в ряду: до восьми для Inline и до двенадцати для Reply. */
    columns: z.number().min(1).max(MAX_KEYBOARD_COLUMNS).default(2),
    autoLayout: z.boolean(),
  }).optional(),
  /** Клавиатура скрывается после использования */
  oneTimeKeyboard: z.boolean().optional().default(false),
  /** Изменить размер клавиатуры под кнопки */
  resizeKeyboard: z.boolean().optional(),

  // --- Множественный выбор ---
  /** Разрешить множественный выбор */
  allowMultipleSelection: z.boolean().optional().default(false),
  /** Переменная для хранения выборов */
  multiSelectVariable: z.string().optional(),
  /** Символ выбранной галочки (без группы) */
  checkmarkSymbol: z.string().optional().default('✅'),
  /** Символ выбранного радио */
  radioSelectedSymbol: z.string().optional().default('🔘'),
  /** Символ невыбранного радио */
  radioUnselectedSymbol: z.string().optional().default('⚪️'),
  /** ID узла для callback_data */
  nodeId: z.string().optional(),
  /** Кнопка завершения выбора */
  completeButton: z.object({
    text: z.string(),
    target: z.string(),
  }).optional(),

  // --- Условные сообщения ---
  /** Условные сообщения включены */
  enableConditionalMessages: z.boolean().optional().default(false),
  /** Массив условий */
  conditionalMessages: z.array(z.object({
    variable: z.string(),
    operator: z.enum(['equals', 'contains', 'greater_than', 'less_than']),
    value: z.string(),
    message: z.string(),
    keyboard: z.string().optional(),
  })).optional(),
  /** Переменная условной клавиатуры */
  conditionalKeyboardVar: z.string().optional(),

  // --- Медиа ---
  /** Есть ли изображение */
  hasImage: z.boolean().optional().default(false),
  /** URL изображения */
  imageUrl: z.string().optional(),
  /** URL документа */
  documentUrl: z.string().optional(),
  /** URL видео */
  videoUrl: z.string().optional(),
  /** URL аудио */
  audioUrl: z.string().optional(),

  // --- Форматирование ---
  /** Режим форматирования */
  parseMode: z.enum(['html', 'markdown', 'none']).optional().default('none'),

  // --- Служебные ---
  /** Уровень отступа */
  indentLevel: z.string().optional().default(''),
  /** Массив всех ID узлов */
  allNodeIds: z.array(z.string()).optional().default([]),
});

export type KeyboardParams = z.infer<typeof keyboardParamsSchema>;
