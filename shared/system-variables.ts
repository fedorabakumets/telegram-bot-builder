/** @fileoverview Общий каталог системных переменных для редактора и проверок пользовательских имён. */
import { getAllSystemVariables } from './system-variables-config';

/** Интерфейс описания системной переменной */
export interface SystemVariable {
  /** Имя переменной для использования в шаблонах */
  name: string;
  /** ID источника переменной (всегда 'system') */
  nodeId: 'system';
  /** Тип источника (всегда 'system') */
  nodeType: 'system';
  /** Описание переменной на русском языке */
  description: string;
  /** Таблица-источник (опционально) */
  sourceTable?: string;
}

/**
 * Список системных переменных Telegram Bot Builder.
 * Всегда доступны для использования в текстах, клавиатурах, условиях.
 * Генерируются автоматически из схем таблиц БД.
 * @constant {SystemVariable[]}
 */
export const SYSTEM_VARIABLES: SystemVariable[] = [
  // Базовые переменные из Telegram API
  { name: 'user_name', nodeId: 'system', nodeType: 'system', description: 'Отображаемое имя пользователя (first_name или username)', sourceTable: 'bot_users' },
  { name: 'chat_id', nodeId: 'system', nodeType: 'system', description: 'ID чата', sourceTable: null as any },
  { name: 'bot_name', nodeId: 'system', nodeType: 'system', description: 'Имя бота', sourceTable: null as any },
  // Переменные нажатой кнопки (доступны после любого нажатия инлайн-кнопки)
  { name: 'callback_data', nodeId: 'system', nodeType: 'system', description: 'Данные последней нажатой инлайн-кнопки (callback_data)', sourceTable: null as any },
  { name: 'button_text', nodeId: 'system', nodeType: 'system', description: 'Текст последней нажатой инлайн-кнопки', sourceTable: null as any },
  // Переменные сообщения
  { name: 'message_id', nodeId: 'system', nodeType: 'system', description: 'ID последнего сообщения', sourceTable: null as any },
  { name: 'message_text', nodeId: 'system', nodeType: 'system', description: 'Текст последнего сообщения от пользователя', sourceTable: null as any },
  { name: 'message_type', nodeId: 'system', nodeType: 'system', description: 'Тип содержимого сообщения (text, photo, video и т.д.)', sourceTable: null as any },
  { name: 'chat_type', nodeId: 'system', nodeType: 'system', description: 'Тип чата (private, group, supergroup, channel)', sourceTable: null as any },
  { name: 'reply_to_user_id', nodeId: 'system', nodeType: 'system', description: 'ID автора сообщения, на которое ответили', sourceTable: null as any },
  { name: 'reply_to_username', nodeId: 'system', nodeType: 'system', description: 'Username автора сообщения-ответа', sourceTable: null as any },
  { name: 'reply_to_first_name', nodeId: 'system', nodeType: 'system', description: 'Имя автора сообщения-ответа', sourceTable: null as any },
  { name: 'reply_to_last_name', nodeId: 'system', nodeType: 'system', description: 'Фамилия автора сообщения-ответа', sourceTable: null as any },
  { name: 'reply_to_message_id', nodeId: 'system', nodeType: 'system', description: 'ID сообщения, на которое ответили', sourceTable: null as any },
  { name: 'reply_to_text', nodeId: 'system', nodeType: 'system', description: 'Текст сообщения, на которое ответили', sourceTable: null as any },
  // Дата и время
  { name: 'current_date', nodeId: 'system', nodeType: 'system', description: 'Текущая дата (YYYY-MM-DD)', sourceTable: null as any },
  { name: 'current_time', nodeId: 'system', nodeType: 'system', description: 'Текущее время (HH:MM:SS)', sourceTable: null as any },
  { name: 'current_datetime', nodeId: 'system', nodeType: 'system', description: 'Текущие дата и время', sourceTable: null as any },
  // Язык пользователя
  { name: 'language_code', nodeId: 'system', nodeType: 'system', description: 'Код языка пользователя (ru, en и т.д.)', sourceTable: null as any },
  // Переменные из схем таблиц
  ...getAllSystemVariables()
];
