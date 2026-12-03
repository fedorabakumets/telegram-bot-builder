/** @fileoverview Настройки сохранения ответа HTTP-ноды и справка из описания операции OpenAPI. */
import { useId } from 'react';
import type { OperationTemplate } from '@shared/api-collections/types';
import type { Node } from '@shared/schema';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { HttpOutputVariableField } from '../common/http-output-variable-field';
import type { Variable } from '../../../inline-rich/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** Свойства редактора результата HTTP-запроса. */
interface HttpResponseSettingsProps {
  /** Переменные сценария, доступные в меню назначения. */
  textVariables?: Variable[];
  /** Настройки выбранной ноды. */
  data: Node['data'];
  /** Описание успешного ответа, если его опубликовал автор коллекции. */
  successResponse?: OperationTemplate['successResponse'];
  /** Обновляет настройки текущей ноды. */
  onUpdate: (patch: Partial<Node['data']>) => void;
}

/**
 * Показывает, откуда придёт ответ, в какую переменную он попадёт и как обратиться к ней.
 * @param props - Настройки запроса, справка из коллекции и обработчик изменений.
 * @returns Поля для результата одного запроса или пакета.
 */
export function HttpResponseSettings({ data, successResponse, onUpdate, textVariables }: HttpResponseSettingsProps) {
  const id = useId();
  const batch = !!data.httpRequestBatchEnabled;
  const variable = batch ? (data.httpRequestBatchResultVariable ?? '') : (data.httpRequestResponseVariable ?? 'response');
  const format = data.httpRequestResponseFormat || (data.httpRequestUrl?.includes('.xml') ? 'xml' : 'autodetect');
  const operation = data.httpCollectionOperation;
  const bodyless = (data.httpRequestMethod ?? operation?.method) === 'HEAD'
    || successResponse?.status === '204' || successResponse?.status === '205';
  const fields = successResponse?.fields ?? [];
  /** @param name - Имя переменной для записи результата запроса или пакета. */
  const saveTo = (name: string) => onUpdate(batch
    ? { httpRequestBatchResultVariable: name }
    : { httpRequestResponseVariable: name });

  return <div className="min-w-0 space-y-3">
    <div>
      <h3 className="mb-2 text-xs font-semibold leading-4 text-foreground"><Label htmlFor={id} className="block text-xs font-semibold leading-4">
        {batch ? 'Список результатов сохранить в' : 'Ответ сохранить в'}
      </Label></h3>
      <HttpOutputVariableField label={batch ? 'списка результатов' : 'ответа'} variables={textVariables} onSelect={saveTo}>
        <Input id={id} className="h-8 font-mono text-xs" value={variable}
          placeholder={batch ? 'results' : 'response'} aria-describedby={id + '-usage'}
          onChange={event => saveTo(event.currentTarget.value)} />
      </HttpOutputVariableField>
      <p id={id + '-usage'} className="mt-1.5 text-xs leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
        {variable.trim() ? <>В следующих нодах используйте <code className="text-foreground">{`{${variable}}`}</code>.</>
          : 'Введите имя переменной, чтобы использовать результат в следующих нодах.'}
      </p>
    </div>
    <div className="space-y-1 border-l-2 border-border pl-2.5 text-xs leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
      {batch ? <p>Пакетный запрос сохраняет список результатов по всем элементам.</p> : <>
        <p>{bodyless ? 'Ответ без тела' : 'Сюда попадут данные ответа'} от {operation?.collectionTitle || 'API'}
          {operation?.operationId && <> на вызов <code className="text-foreground">{operation.operationId}</code></>}.</p>
        {successResponse && <p>По документации — HTTP {successResponse.status}
          {!bodyless && successResponse.mediaType && <> · {successResponse.mediaType}</>}</p>}
      </>}
      {!batch && successResponse?.description && <p>{successResponse.description}</p>}
      {!batch && !bodyless && fields.length > 0 && <p>Поля ответа — <code>{fields.join(', ')}</code>.</p>}
    </div>
    {!batch && <div className="space-y-1.5">
      <Label htmlFor={id + '-format'} className="block text-xs">Формат ответа</Label>
      <Select value={format} onValueChange={value => onUpdate({ httpRequestResponseFormat: value as Node['data']['httpRequestResponseFormat'] })}>
        <SelectTrigger id={id + '-format'} className="h-8 w-full text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="autodetect">Автоопределение</SelectItem>
          <SelectItem value="json">JSON</SelectItem>
          <SelectItem value="xml">XML</SelectItem>
          <SelectItem value="text">Текст</SelectItem>
          <SelectItem value="file">Файл (base64)</SelectItem>
        </SelectContent>
      </Select>
    </div>}
  </div>;
}
