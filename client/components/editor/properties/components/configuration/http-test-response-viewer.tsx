/** @fileoverview Статус, длительность и содержимое ответа последней проверки HTTP-запроса. */
import { useState } from 'react';
import type { HttpRequestTestResult } from '@shared/http-request-test';
import type { OperationTemplate } from '@shared/api-collections/types';
import { copyTextToClipboard } from '@/utils/copy-text';
import { HttpResponseCopyButton, httpResponseRootPath, HttpTestJsonEntry } from './http-test-json-tree';

/** Данные ответа и текущая переменная, в которую его сохраняет сценарий. */
interface HttpTestResponseViewerProps {
  /** Полученный от сервера результат одной проверки. */
  result: HttpRequestTestResult;
  /** Имя из настройки «Данные от API сохранить в». */
  responseVariable: string;
  /** Описания статусов и полей ответа из коллекции. */
  guide?: OperationTemplate;
}

/**
 * Отображает последний ответ, сбрасывая раскрытые поля и обратную связь при новом запуске.
 * @param props - Метаданные проверки, тело ответа и имя переменной сценария.
 * @returns Просмотр JSON или текстового ответа.
 */
export function HttpTestResponseViewer(props: HttpTestResponseViewerProps) {
  return <ResponseContent key={JSON.stringify([props.result.capturedAt, props.responseVariable])} {...props} />;
}

/**
 * Выводит неподготовленный текст только как текст и копирует путь в синтаксисе сценария.
 * @param props - Полученное тело и контекст подстановки.
 * @returns Статус выполнения и раскрываемое содержимое ответа.
 */
function ResponseContent({ result, responseVariable, guide }: HttpTestResponseViewerProps) {
  const [feedback, setFeedback] = useState('');
  const root = httpResponseRootPath(responseVariable);
  const captured = new Date(result.capturedAt);
  /** Выбирает схему для полученного HTTP-статуса с приоритетом точного кода. */
  const status = String(result.status);
  const statusRange = status[0] + 'XX';
  const statuses = guide?.responseStatuses ?? [];
  const schemaStatus = statuses.includes(status) ? status : statuses.includes(statusRange) ? statusRange : 'default';
  const descriptions = guide?.responseFieldDescriptions?.[schemaStatus];
  /** Сообщает результат записи, позволяя выделить путь вручную при отказе браузера. */
  async function copyPath(template: string) {
    const copied = await copyTextToClipboard(template);
    setFeedback(copied ? 'Путь скопирован' : `Скопируйте путь вручную: ${template}`);
  }
  return <div className="min-w-0 space-y-2 text-xs">
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-muted-foreground">
      <span className={result.status >= 200 && result.status < 300 ? 'font-medium text-green-700 dark:text-green-400'
        : 'font-medium text-foreground'}>HTTP {result.status}</span>
      <span>{result.durationMs} мс</span>
      {Number.isFinite(captured.getTime()) && <time dateTime={result.capturedAt} title={captured.toLocaleString('ru-RU')}>
        {captured.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </time>}
      {result.format === 'json' && root && <div className="ml-auto">
        <HttpResponseCopyButton template={`{${root}}`} onCopy={copyPath} />
      </div>}
    </div>
    {/* Прокрутка панели свойств даёт доступ к ответу любой высоты. */}
    <div className="min-w-0 rounded-md border border-border bg-muted/25 px-2 py-1 font-mono leading-5 text-foreground">
      {result.format === 'json' ? <ul>
        <HttpTestJsonEntry label="Ответ" value={result.body} path={root} onCopy={copyPath} descriptions={descriptions} hideContainer />
      </ul> : <div className="flex items-start gap-1">
        <pre className="min-w-0 flex-1 whitespace-pre-wrap py-1 font-mono [overflow-wrap:anywhere]">
          {typeof result.body === 'string' && result.body !== '' ? result.body : 'Ответ без тела'}
        </pre>
        {root && <HttpResponseCopyButton template={`{${root}}`} onCopy={copyPath} />}
      </div>}
    </div>
    <p role="status" className="select-text break-all text-muted-foreground empty:hidden">{feedback}</p>
  </div>;
}
