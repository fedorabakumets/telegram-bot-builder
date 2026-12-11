/** @fileoverview Выбор необязательных query-параметров и заголовков для первоначального показа в HTTP-ноде. */
import { useLayoutEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { MAX_VISIBLE_FIELDS, type CollectionMeta, type OperationTemplate, type VisibleOperationField } from '@shared/api-collections/types';
import { canSelectVisibleField, parameterKey } from '@shared/api-collections/operation-fields';
import { collectionSessionSignal } from '@/utils/collection-session-cache';
import { isEditableOperationParameter } from './operation-inputs';
import { useVisibleFieldsSave } from './use-visible-fields-save';

/** Свойства формы одной операции. */
interface VisibleFieldsFormProps {
  /** Проект коллекции. */
  projectId: number;
  /** Сохранённая коллекция. */
  collection: CollectionMeta;
  /** Последняя версия описания полей с сервера. */
  operation: OperationTemplate;
}

/** Различает одноимённые заголовки и параметры строки запроса. */
function fieldKey(field: VisibleOperationField) {
  return parameterKey(field.in, field.name);
}

/**
 * Помечает обязательные поля и позволяет одним действием сохранить выбранные необязательные поля.
 * @param props - Сохранённая операция и её проект.
 * @returns Форма выбора видимости без значений запроса.
 */
export function VisibleFieldsForm({ projectId, collection, operation }: VisibleFieldsFormProps) {
  const [draft, setDraft] = useState<Set<string> | null>(null);
  const { status, save, message, resetStatus } = useVisibleFieldsSave(projectId, collection, operation);
  const session = collectionSessionSignal(useQueryClient());
  useLayoutEffect(() => {
    /** При смене аккаунта закрывает также локальный, ещё не отправленный черновик. */
    const reset = () => { setDraft(null); resetStatus(); };
    session.addEventListener('abort', reset, { once: true });
    return () => session.removeEventListener('abort', reset);
  }, [session, resetStatus]);
  const fields = operation.parameters.filter(isEditableOperationParameter);
  const optional = fields.filter(field => !field.required && canSelectVisibleField(field.in, field.name));
  const baseline = new Set(optional.filter(field => field.showInitially).map(fieldKey));
  const selection = draft ?? baseline;
  const dirty = selection.size !== baseline.size || [...selection].some(key => !baseline.has(key));
  const saving = status === 'saving';

  /** Меняет только локальный черновик отмеченных полей. */
  function toggle(field: VisibleOperationField, checked: boolean) {
    const next = new Set(selection);
    if (checked) next.add(fieldKey(field));
    else next.delete(fieldKey(field));
    setDraft(next);
    resetStatus();
  }

  /** Успешный ответ становится основой формы; при ошибке остаётся черновик. */
  async function submit() {
    const selected = optional.filter(field => selection.has(fieldKey(field))).map(({ name, in: location }) => ({ name, in: location }));
    if (await save(selected)) setDraft(null);
  }
  if (!fields.length) return <p className="text-sm text-muted-foreground">У операции нет доступных query-параметров и заголовков.</p>;
  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (dirty && !saving) void submit(); }}>
    <p className="text-sm text-muted-foreground">Отмеченные поля сразу появятся в настройках HTTP-ноды.</p>
    {(['query', 'header'] as const).map(location => {
      const group = fields.filter(field => field.in === location);
      if (!group.length) return null;
      return <fieldset key={location} className="min-w-0">
        <legend className="mb-2 text-sm font-semibold">{location === 'query' ? 'Query-параметры' : 'Заголовки'}</legend>
        <ul className="divide-y rounded-md border">
          {group.map(field => <li key={field.name} className="space-y-1 px-3 py-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="break-all font-mono text-sm">{field.name}</span>
              {field.required ? <span className="text-xs text-muted-foreground">Обязательно · всегда видно</span> :
                !canSelectVisibleField(field.in, field.name) ? <span className="text-xs text-muted-foreground">Только ручная настройка</span> :
                <label className="inline-flex cursor-pointer items-center gap-2 py-1 text-xs">
                  <input type="checkbox" className="size-4 accent-foreground" aria-label={`Показывать сразу: ${field.name} (${location})`}
                    checked={selection.has(fieldKey(field))} disabled={saving || (!selection.has(fieldKey(field)) && selection.size >= MAX_VISIBLE_FIELDS)}
                    onChange={event => toggle(field, event.target.checked)} /> Показывать сразу
                </label>}
            </div>
            {field.title && field.title !== field.name && <p className="break-words text-sm">{field.title}</p>}
            {field.description && <p className="whitespace-pre-line break-words text-xs text-muted-foreground">{field.description}</p>}
          </li>)}
        </ul>
      </fieldset>;
    })}
    {optional.length > 0 && <div className="flex flex-wrap items-center gap-3">
      <Button type="submit" variant="outline" size="sm" disabled={saving || !dirty}>{saving ? 'Сохраняем…' : 'Сохранить'}</Button>
      {status === 'saved' && <p role="status" className="text-sm text-muted-foreground">Настройка сохранена.</p>}
      {status === 'error' && <p role="alert" className="text-sm text-destructive">{message}</p>}
      {selection.size >= MAX_VISIBLE_FIELDS && <p className="text-xs text-muted-foreground">Можно выбрать до {MAX_VISIBLE_FIELDS} полей.</p>}
    </div>}
  </form>;
}
