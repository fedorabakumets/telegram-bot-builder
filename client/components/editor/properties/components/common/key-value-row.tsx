/** @fileoverview Строка ввода пары ключ-значение с доступным пояснением из спецификации. */
import { useId } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { HttpParameterNote, type HttpParameterHint } from './http-parameter-note';
import { HttpParameterValue } from './http-parameter-value';
import type { KeyValuePair } from './key-value-editor';
import type { Variable } from '../../../inline-rich/types';

/** Настройки редактируемой строки. */
interface KeyValueRowProps {
  /** Текущие имя и значение. */
  pair: KeyValuePair;
  /** Переменные для текущего поля значения. */
  textVariables?: Variable[];
  /** Метаданные соответствующего поля OpenAPI, если оно описано. */
  hint?: HttpParameterHint;
  /** Имя задано схемой и строка представлена всегда. */
  fixed?: 'initial' | 'saved-empty';
  /** Пустое значение уже включено в HTTP-запрос. */
  storedEmpty?: boolean;
  /** Строка представляет отключённый параметр коллекции. */
  omitted?: boolean;
  /** Отключает передачу значения, сохраняя строку. */
  onOmit?: () => void;
  /** Подсказка для нового имени. */
  keyPlaceholder: string;
  /** Подсказка для нового значения. */
  valuePlaceholder: string;
  /** Меняет поле текущей пары. */
  onChange: (field: 'key' | 'value', value: string) => void;
  /** Удаляет данную пару. */
  onRemove: () => void;
}

/**
 * Связывает поле значения с пояснением и отмечает обязательный параметр в текущей строке.
 * @param props - Данные и обработчики изменения пары.
 * @returns Редактируемые поля с кнопкой удаления.
 */
export function KeyValueRow({ pair, textVariables, hint, fixed, storedEmpty, omitted, onOmit, keyPlaceholder, valuePlaceholder, onChange, onRemove }: KeyValueRowProps) {
  const descriptionId = useId();
  const valueId = useId();
  const title = hint?.title?.trim();
  const showTitle = Boolean(title && title !== hint?.name);
  const describedBy = [showTitle && `${valueId}-title`, hint?.description?.trim() && descriptionId].filter(Boolean).join(' ');
  return <div className="min-w-0 space-y-1">
    {showTitle && <label id={`${valueId}-title`} htmlFor={valueId}
      className="block text-xs font-medium text-foreground [overflow-wrap:anywhere]">{title}</label>}
    <div className="flex items-center gap-1.5">
      <div className="relative min-w-0 flex-1">
        <Input aria-label="Имя параметра" readOnly={!!fixed || omitted} value={pair.key} onChange={event => onChange('key', event.target.value)}
          placeholder={keyPlaceholder} className={`h-7 w-full font-mono text-xs ${hint?.required ? 'pr-5' : ''}`} />
        {hint?.required && <span aria-hidden="true" title="Обязательный параметр"
          className="pointer-events-none absolute right-2 top-1 text-sm font-bold text-destructive">*</span>}
      </div>
      <HttpParameterValue id={valueId} name={pair.key || 'параметра'} value={pair.value}
        textVariables={textVariables}
        type={hint?.type} enumValues={hint?.enumValues} required={hint?.required} storedEmpty={storedEmpty}
        describedBy={describedBy || undefined} placeholder={valuePlaceholder}
        onChange={value => onChange('value', value)} onOmit={hint && !hint.required ? onOmit : undefined} />
      <div className="h-7 w-7 shrink-0">
        {(fixed !== 'initial' || pair.value !== '') && <Button type="button" variant="ghost" size="icon"
          aria-label={`${fixed ? 'Очистить' : 'Удалить'} ${pair.key || 'параметр'}`}
          className="h-7 w-7 text-muted-foreground hover:text-destructive"
          onClick={fixed === 'initial' && hint?.required ? () => onChange('value', '') : onRemove}>
          <X className="h-3.5 w-3.5" />
        </Button>}
      </div>
    </div>
    {hint && <HttpParameterNote id={descriptionId} parameter={hint} />}
    {omitted && !hint && <p className="text-xs text-muted-foreground">Не передаётся. Введите значение, чтобы включить параметр.</p>}
  </div>;
}
