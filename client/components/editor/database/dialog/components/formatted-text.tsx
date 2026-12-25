/**
 * @fileoverview Компонент форматированного текста для диалога
 * @description Рендерит HTML с поддержкой тегов Telegram (b, i, u, s, code и др.)
 * через единый парсер из formatting-parser.
 */

import { useMemo } from 'react';
import { parseHTML } from '@/components/editor/inline-rich/utils/formatting-parser';
import { highlightMessageText } from '../utils/highlight-message-text';

/**
 * Свойства компонента форматированного текста
 */
interface FormattedTextProps {
  /** Текст с HTML-тегами (может быть null или undefined) */
  text?: string | null;
  /** Тип сообщения для выбора цветовой схемы */
  messageType: 'bot' | 'user';
  /** Фраза для подсветки внутри текста выбранного совпадения. */
  highlightTerm?: string;
}

/**
 * Компонент текста с поддержкой HTML-форматирования.
 * Возвращает null если текст пустой или отсутствует.
 * @param props - Свойства компонента
 * @returns JSX-элемент с форматированным текстом или null
 */
export function FormattedText({ text, messageType, highlightTerm = '' }: FormattedTextProps) {
  const isBot = messageType === 'bot';

  /** Парсим HTML в JSX только при изменении текста */
  const formattedContent = useMemo(() => {
    if (typeof text !== 'string' || !text.trim()) return null;
    return highlightMessageText(parseHTML(text.trimEnd()), highlightTerm);
  }, [text, highlightTerm]);

  // Не рендерим пустой блок
  if (!formattedContent) return null;

  return (
    <div
      className={`dialog-message-text rounded-lg px-3 py-2 ${
        isBot
          ? 'bg-green-100 dark:bg-green-900/50 text-green-900 dark:text-green-100'
          : 'border border-zinc-200 bg-white text-foreground dark:border-zinc-800 dark:bg-[#181818]'
      }`}
    >
      {/** Блоки кода и цитаты могут содержать блочные элементы, недопустимые в абзаце. */}
      <div className="text-sm whitespace-pre-wrap break-words">
        {formattedContent}
      </div>
    </div>
  );
}
