/**
 * @fileoverview Типы для раскладки клавиатуры
 * @module components/editor/properties/types/keyboard-layout
 */

/** Конфигурация одного ряда клавиатуры */
export interface KeyboardRow {
  /** Массив ID кнопок в ряду */
  buttonIds: string[];
}

/** Раскладка клавиатуры */
export interface KeyboardLayout {
  /** Массив рядов кнопок */
  rows: KeyboardRow[];
  /** Количество колонок: Inline 1–8, Reply 1–12 */
  columns: number;
  /** Использовать автоматическую раскладку */
  autoLayout: boolean;
}

/** Пресет раскладки клавиатуры */
export interface KeyboardPreset {
  /** Название пресета */
  name: string;
  /** Количество колонок с учётом предела Inline 8 или Reply 12 */
  columns: number;
  /** Описание пресета */
  description: string;
}

/** Конфигурация динамических кнопок */
export interface DynamicButtonsConfig {
  /** Видимость кнопок после нажатия. Без настройки клавиатура остаётся на месте. */
  afterClick?: 'keep' | 'hide_button' | 'hide_keyboard';
  /** Дополнительные поля сохранённой конфигурации */
  [key: string]: unknown;
  /** Имя переменной с HTTP-ответом */
  sourceVariable: string;
  /** Путь к массиву внутри ответа */
  arrayPath: string;
  /** Шаблон текста кнопки, например {name} */
  textTemplate: string;
  /** Шаблон callback_data, например project_{id} */
  callbackTemplate: string;
  /** Источник стиля кнопки */
  styleMode: 'field' | 'template' | 'none';
  /** Поле для стиля кнопки, когда styleMode=field */
  styleField: string;
  /** Шаблон стиля кнопки, когда styleMode=template */
  styleTemplate: string;
  /** Количество колонок динамической Inline-клавиатуры (1–8) */
  columns: number;
  /** Устаревший псевдоним для совместимости */
  variable?: string;
  /** Устаревший псевдоним для совместимости */
  arrayField?: string;
  /** Устаревший псевдоним для совместимости */
  textField?: string;
  /** Устаревший псевдоним для совместимости */
  callbackField?: string;
}
