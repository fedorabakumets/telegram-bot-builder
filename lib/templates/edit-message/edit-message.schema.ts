/**
 * @fileoverview Zod схема для валидации параметров узла edit_message
 * @module templates/edit-message/edit-message.schema
 */

import { z } from 'zod';
import { dynamicButtonAfterClickSchema } from '../../../shared/schema/tables/dynamic-button-after-click';

/**
 * Схема одного узла edit_message.
 * Все поля строковые; режимы — произвольные строки для гибкости.
 */
const editMessageEntrySchema = z.object({
  /** ID узла edit_message */
  nodeId: z.string(),
  /** ID следующего узла */
  targetNodeId: z.string(),
  /** Тип следующего узла */
  targetNodeType: z.string(),
  /** Паттерн callback_data (customCallbackData от кнопок, ведущих к этому узлу) */
  callbackPattern: z.string().optional(),
  /** Режим редактирования: 'text' | 'markup' | 'both' */
  editMode: z.string(),
  /** Новый текст сообщения */
  editMessageText: z.string(),
  /** Режим форматирования: 'html' | 'markdown' | 'none' */
  editFormatMode: z.string(),
  /** Источник ID сообщения: 'last_bot_message' | 'custom' */
  editMessageIdSource: z.string(),
  /** ID сообщения вручную или {переменная} */
  editMessageIdManual: z.string(),
  /** Режим клавиатуры: 'keep' | 'remove' | 'node' */
  editKeyboardMode: z.string(),
  /** ID keyboard-узла */
  editKeyboardNodeId: z.string(),
  /** Кнопки keyboard-узла */
  keyboardButtons: z.array(z.object({
    id: z.string(),
    text: z.string(),
    action: z.string(),
    target: z.string().optional(),
    url: z.string().optional(),
    customCallbackData: z.string().optional(),
    style: z.string().optional(),
  })).optional().default([]),
  /** Конфигурация динамических кнопок */
  keyboardDynamicButtons: z.object({
    sourceVariable: z.string(),
    arrayPath: z.string(),
    textTemplate: z.string(),
    callbackTemplate: z.string(),
    /** По умолчанию клавиатура остаётся без изменений. */
    afterClick: dynamicButtonAfterClickSchema.default('keep'),
    columns: z.number(),
  }).nullable().optional(),
  /** Включены ли динамические кнопки */
  keyboardEnableDynamicButtons: z.boolean().optional().default(false),
  /** Раскладка клавиатуры (группировка кнопок по рядам) */
  keyboardLayout: z.object({
    rows: z.array(z.object({
      buttonIds: z.array(z.string()),
    })),
    columns: z.number(),
    autoLayout: z.boolean(),
  }).nullable().optional(),
});

/**
 * Схема параметров шаблона узла edit_message
 */
export const editMessageParamsSchema = z.object({
  /** Массив узлов edit_message */
  entries: z.array(editMessageEntrySchema),
});

export type EditMessageParams = z.infer<typeof editMessageParamsSchema>;
