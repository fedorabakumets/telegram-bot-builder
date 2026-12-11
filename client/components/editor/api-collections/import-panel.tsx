/** @fileoverview Выбор локального OpenAPI JSON и явное подтверждение импорта в проект. */
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { parseOpenApi } from '@shared/api-collections/parser';
import { CollectionImportError, MAX_SPEC_BYTES, type CollectionMeta } from '@shared/api-collections/types';
import { ImportPreview } from './import-preview';
import { saveCollection } from './import-request';

/** Свойства экрана импорта внутри каталога. */
interface ImportProps {
  /** Идентификатор проекта назначения. */
  projectId: number;
  /** Закрывает форму и возвращает в каталог. */
  onCancel: () => void;
  /** Показывает добавленную коллекцию. */
  onSaved: (metadata: CollectionMeta) => void;
}

/**
 * При смене проекта сбрасывает выбранный файл и результаты разбора.
 * @param props - Проект и действия диалога.
 * @returns Экран выбора файла и предпросмотра.
 */
export function ApiCollectionImport(props: ImportProps) {
  return <ImportForm key={props.projectId} {...props} />;
}

/**
 * Удерживает файл на устройстве до подтверждения и отбрасывает запоздалые ответы.
 * @param props - Текущий проект, отмена и переход к сохранённой коллекции.
 * @returns Форма импорта.
 */
function ImportForm({ projectId, onCancel, onSaved }: ImportProps) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const selection = useRef(0);
  const submitting = useRef<AbortController | null>(null);
  const [preview, setPreview] = useState<{
    /** Порядок выбора файла. */ sequence: number;
    /** Исходные байты подтверждаемого файла. */ file: File;
    /** Локальный результат валидации. */ data: ReturnType<typeof parseOpenApi>;
  } | null>(null);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fileError, setFileError] = useState('');
  const [saveError, setSaveError] = useState('');
  useLayoutEffect(() => () => {
    selection.current++;
    submitting.current?.abort();
  }, []);

  /**
   * Проверяет размер до чтения и декодирует UTF-8 без замены ошибочных символов.
   * @param file - Текущий выбор пользователя.
   */
  async function read(file?: File) {
    const sequence = ++selection.current;
    setPreview(null); setFileError(''); setSaveError(''); setReading(false);
    if (!file) return;
    if (file.size > MAX_SPEC_BYTES) {
      setFileError(`Выберите JSON-файл размером до ${MAX_SPEC_BYTES / 1048576} МиБ.`);
      return;
    }
    setReading(true);
    try {
      const buffer = await file.arrayBuffer();
      if (sequence !== selection.current) return;
      const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
      setPreview({ sequence, file, data: parseOpenApi(text) });
    } catch (error) {
      if (sequence !== selection.current) return;
      setFileError(error instanceof CollectionImportError
        ? [error.message, error.pointer].filter(Boolean).join(' · ')
        : 'Не удалось прочитать файл. Выберите JSON в кодировке UTF-8.');
      input.current?.focus();
    } finally {
      if (sequence === selection.current) setReading(false);
    }
  }

  /** Подтверждает ровно тот файл, предпросмотр которого видит пользователь. */
  async function confirm() {
    if (!preview || preview.sequence !== selection.current || submitting.current) return;
    const request = new AbortController();
    submitting.current = request;
    setSaving(true); setSaveError('');
    try {
      const metadata = await saveCollection(projectId, preview.file, request.signal);
      if (!request.signal.aborted) onSaved(metadata);
    } catch (error) {
      if (!request.signal.aborted) setSaveError(error instanceof Error && !(error instanceof TypeError)
        ? error.message : 'Не удалось связаться с сервером. Проверьте соединение и повторите.');
    } finally {
      submitting.current = null;
      if (!request.signal.aborted) setSaving(false);
    }
  }
  return <div className="min-w-0 space-y-4">
    <div className="space-y-2">
      <label htmlFor={inputId} className="text-sm font-medium">Файл OpenAPI JSON</label>
      <Input id={inputId} type="file" accept=".json,application/json" ref={input} disabled={saving}
        aria-invalid={Boolean(fileError)} aria-describedby={`${inputId}-hint${fileError ? ' ' + inputId + '-error' : ''}`}
        onChange={event => void read(event.currentTarget.files?.[0])} />
      <p id={inputId + '-hint'} className="text-xs text-muted-foreground">
        OpenAPI 3.0 или 3.1, до {MAX_SPEC_BYTES / 1048576} МиБ. После добавления описания будут видны участникам проекта.
      </p>
      {fileError && <p id={inputId + '-error'} role="alert" className="break-words text-sm text-destructive">{fileError}</p>}
      {reading && <p role="status" className="text-sm text-muted-foreground">Читаем файл…</p>}
    </div>
    {preview && <ImportPreview key={preview.sequence} heading="Предпросмотр" collection={preview.data} />}
    {saveError && <p role="alert" className="break-words text-sm text-destructive">{saveError}</p>}
    <div className="flex flex-wrap justify-end gap-2">
      <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>Отмена</Button>
      <Button type="button" disabled={!preview || saving} onClick={() => void confirm()}>
        {saving ? 'Добавляем…' : 'Добавить коллекцию'}
      </Button>
    </div>
  </div>;
}
