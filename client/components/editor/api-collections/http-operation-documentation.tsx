/** @fileoverview Блок внешней документации выбранной операции в настройках HTTP-ноды. */
import { useId } from 'react';
import { safeOperationDocumentationUrl } from '@shared/api-collections/operation-documentation';
import type { OperationTemplate } from '@shared/api-collections/types';

/**
 * Показывает описание справки и полный адрес, который указал автор операции в OpenAPI.
 * @param guide - Поля внешней документации текущей операции.
 * @returns Информационный раздел или null при отсутствии подходящей ссылки.
 */
export function HttpOperationDocumentation(guide: Pick<OperationTemplate, 'documentationUrl' | 'documentationDescription'>) {
  const headingId = useId();
  const href = safeOperationDocumentationUrl(guide.documentationUrl);
  if (!href) return null;
  return <section aria-labelledby={headingId} className="min-w-0 space-y-1.5 px-4 py-3">
    <h3 id={headingId} className="text-xs font-semibold text-foreground">Подробнее</h3>
    {guide.documentationDescription && <p className="whitespace-pre-line text-sm text-muted-foreground [overflow-wrap:anywhere]">
      {guide.documentationDescription}
    </p>}
    <a href={href} target="_blank" rel="noopener noreferrer" title="Открыть в новой вкладке"
      className="block w-fit max-w-full rounded-sm text-xs leading-5 text-primary underline underline-offset-2 [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
      {href}
    </a>
  </section>;
}
