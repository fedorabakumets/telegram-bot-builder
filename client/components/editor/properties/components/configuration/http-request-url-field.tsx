/** @fileoverview Редактор полного HTTP-адреса с мягким переносом и точным локальным вводом. */
import { useLayoutEffect, useRef, useState } from 'react';
import { Textarea } from '@/components/ui/textarea';
import type { Variable } from '../../../inline-rich/types';
import { HttpVariableField } from '../common/http-variable-field';

/** Свойства редактируемой проекции URL и query-параметров. */
interface HttpRequestUrlFieldProps {
  /** Переменные, доступные для подстановки в адрес. */
  textVariables?: Variable[];
  /** Полный адрес из настроек запроса. */
  value: string;
  /** Передаёт полный исходный адрес после каждого изменения пользователем. */
  onChange: (fullUrl: string) => void;
  /** Запоминает исходную конфигурацию до посимвольного редактирования адреса. */
  onEditStart?: () => void;
  /** Завершает текущую серию правок адреса. */
  onEditEnd?: () => void;
}

/**
 * Подстраивает высоту однострочного адреса под визуальные переносы на текущей ширине панели.
 * @param field - Поле полного адреса.
 */
function fitHeight(field: HTMLTextAreaElement) {
  const scroll = field.scrollTop;
  field.style.height = 'auto';
  field.style.height = (field.scrollHeight + field.offsetHeight - field.clientHeight) + 'px';
  field.scrollTop = scroll;
}

/**
 * Показывает проекцию запроса и сохраняет незавершённые разделители в черновике, пока пользователь печатает.
 * @param props - Полный адрес и обработчик изменения.
 * @returns Доступное поле с мягким переносом URL.
 */
export function HttpRequestUrlField({ value, onChange, onEditStart, onEditEnd, textVariables }: HttpRequestUrlFieldProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const display = draft ?? value;
  useLayoutEffect(() => { if (field.current) fitHeight(field.current); }, [display]);
  useLayoutEffect(() => {
    const element = field.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    let width = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === element.clientWidth) return;
      width = element.clientWidth;
      fitHeight(element);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <HttpVariableField label="URL запроса" value={display} variables={textVariables} append onChange={onChange}>
    <Textarea ref={field} rows={1} wrap="soft" spellCheck={false} autoCapitalize="none" autoComplete="off"
    aria-label="URL запроса" aria-multiline={false} placeholder="https://api.example.com/endpoint"
    className="block max-h-32 min-h-8 w-full min-w-0 resize-none overflow-y-auto whitespace-pre-wrap break-all px-2 py-1.5 font-mono text-xs leading-5 md:text-xs"
    value={display} onFocus={() => { onEditStart?.(); setDraft(value); }} onBlur={() => { setDraft(null); onEditEnd?.(); }}
    onChange={event => {
      const next = event.currentTarget.value.replace(/[\r\n]/g, '');
      if (draft !== null) setDraft(next);
      onChange(next);
    }}
    onKeyDown={event => {
      if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
      event.preventDefault();
      event.currentTarget.blur();
    }} />
  </HttpVariableField>;
}
