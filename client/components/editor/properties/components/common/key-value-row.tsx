/** @fileoverview Строка ввода пары ключ-значение с доступным пояснением из спецификации. */
import { useId, useState } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { HttpParameterNote, type HttpParameterHint } from './http-parameter-note';
import { HttpParameterValue } from './http-parameter-value';
import { httpValueKind } from './http-parameter-value-kind';
import type { KeyValuePair } from './key-value-editor';
import type { Variable } from '../../../inline-rich/types';

/** Настройки редактируемой строки. */
interface KeyValueRowProps {
  /** Текущие имя и значение. */
  pair: KeyValuePair;
  /** Переменные для текущего поля значения. */
  textVariables?: Variable[];
  /** Показывает управление высотой свободного строкового значения. */
  expandableValue?: boolean;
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
export function KeyValueRow({ pair, textVariables, expandableValue, hint, fixed, storedEmpty, omitted, onOmit, keyPlaceholder, valuePlaceholder, onChange, onRemove }: KeyValueRowProps) {
  const descriptionId = useId();
  const valueId = useId();
  const title = hint?.title?.trim();
  const showTitle = Boolean(title && title !== hint?.name);
  const [expanded, setExpanded] = useState<boolean>();
  const { kind } = httpValueKind(hint?.type);
  /** Числа и списки сохраняют свой контрол, а JSON уже можно растягивать. */
  const canExpand = expandableValue && !hint?.enumValues?.length && !['boolean', 'integer', 'number', 'object', 'array'].includes(kind);
  const containsLineBreak = /[\r\n]/.test(pair.value);
  const multiline = Boolean(canExpand && (containsLineBreak || (expanded ?? pair.key === 'text')));
  const expandLabel = `${multiline ? 'Свернуть' : 'Развернуть'} значение ${pair.key || 'параметра'}`;
  const describedBy = [showTitle && `${valueId}-title`, hint?.description?.trim() && descriptionId].filter(Boolean).join(' ');
  return <div className="min-w-0 space-y-1">
    {showTitle && <label id={`${valueId}-title`} htmlFor={valueId}
      className="block text-xs font-medium text-foreground [overflow-wrap:anywhere]">{title}</label>}
    <div className={`flex gap-1.5 ${multiline ? 'items-start' : 'items-center'}`}>
      <div className={`relative min-w-0 ${multiline ? 'w-20 shrink-0' : 'flex-1'}`}>
        <Input aria-label="Имя параметра" readOnly={!!fixed || omitted} value={pair.key} onChange={event => onChange('key', event.target.value)}
          placeholder={keyPlaceholder} className={`h-7 w-full font-mono text-xs ${hint?.required ? 'pr-5' : ''}`} />
        {hint?.required && <span aria-hidden="true" title="Обязательный параметр"
          className="pointer-events-none absolute right-2 top-1 text-sm font-bold text-destructive">*</span>}
      </div>
      <HttpParameterValue id={valueId} name={pair.key || 'параметра'} value={pair.value}
        textVariables={textVariables}
        type={hint?.type} enumValues={hint?.enumValues} required={hint?.required} storedEmpty={storedEmpty} multiline={multiline}
        describedBy={describedBy || undefined} placeholder={valuePlaceholder}
        onChange={value => onChange('value', value)} onOmit={hint && !hint.required ? onOmit : undefined} />
      {canExpand && !containsLineBreak && <Button type="button" variant="ghost" size="icon"
        aria-label={expandLabel} title={expandLabel} aria-expanded={multiline} aria-controls={valueId}
        className="h-7 w-7 shrink-0 text-muted-foreground" onClick={() => setExpanded(!multiline)}>
        {multiline ? <Minimize2 size={13} aria-hidden /> : <Maximize2 size={13} aria-hidden />}
      </Button>}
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
