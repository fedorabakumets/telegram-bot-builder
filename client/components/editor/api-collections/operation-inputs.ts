/** @fileoverview Подготовка редактируемых входов стандартной HTTP-ноды из описания операции. */
import type { OperationBodyField, OperationParameter, OperationTemplate } from '@shared/api-collections/types';

/**
 * Отбирает имена полей, которые можно перенести без интерпретации как выражения конструктора.
 * @param parameter - Описание параметра из проверенной схемы.
 * @returns Возможность использовать исходное имя в HTTP-настройке.
 */
function usableName(parameter: OperationBodyField) {
  return !!parameter.name && !/[{}\u0000-\u001f\u007f]/u.test(parameter.name);
}

/** Проверяет расположение и возможность передачи строки штатным редактором пар. */
export function isEditableOperationParameter(parameter: OperationParameter): parameter is OperationParameter & { /** Поддерживаемое расположение. */ in: 'query' | 'header' } {
  return usableName(parameter) && (parameter.in === 'query' ||
    (parameter.in === 'header' && /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(parameter.name)));
}

/**
 * Создаёт пустые строки для явно обязательных параметров, сохраняя остальные как варианты добавления.
 * @param operation - Точечное описание операции.
 * @returns Поля ноды и список подсказок.
 */
export function operationInputs(operation: OperationTemplate) {
  const pairs = operation.parameters.filter(isEditableOperationParameter);
  const required = pairs.filter(field => field.required);
  const query = required.filter(field => field.in === 'query').map(field => ({ key: field.name, value: '' }));
  const headers = required.filter(field => field.in === 'header').map(field => [field.name, '']);
  const optionalParameters = pairs.filter(field => !field.required).map(({ name, in: location }) => ({ name, in: location }));
  const warnings: string[] = [];
  if (operation.parameters.some(field => field.in === 'cookie')) warnings.push('Cookie-параметры настраиваются вручную в заголовке Cookie.');
  if (operation.parameters.some(field => (field.in === 'query' || field.in === 'header') && !isEditableOperationParameter(field))) {
    warnings.push('Некоторые имена параметров требуют ручной настройки.');
  }
  if (pairs.some(field => /object|array|json/i.test(field.type))) warnings.push('Для сложных параметров укажите строку в формате, который принимает API.');
  let bodyFormat: 'json' | 'form-urlencoded' | 'raw' = 'json';
  let body = '';
  const descriptor = operation.requestBody;
  if (descriptor) {
    const media = descriptor.mediaType?.split(';', 1)[0].trim().toLowerCase() ?? '';
    const fields = descriptor.fields.filter(field => field.required && usableName(field));
    if (!['POST', 'PUT', 'PATCH'].includes(operation.method)) {
      warnings.push('HTTP-нода передаёт тело для методов POST, PUT и PATCH.');
    } else if (media === 'application/json' || /^[a-z0-9.+-]+\/[a-z0-9._+-]+\+json$/.test(media)) {
      if (descriptor.required && fields.length) {
        body = JSON.stringify(Object.fromEntries(fields.map(field => [field.name, field.type === 'string' ? '' : null])), null, 2);
      }
      if (media !== 'application/json' && !headers.some(([name]) => name.toLowerCase() === 'content-type')) headers.push(['Content-Type', media]);
      warnings.push('Заполните тело JSON по схеме операции.');
    } else if (media === 'application/x-www-form-urlencoded') {
      bodyFormat = 'form-urlencoded';
      if (descriptor.required) body = new URLSearchParams(fields.map(field => [field.name, ''])).toString();
      warnings.push('Значения полей формы указываются в URL-кодировке.');
    } else if (media === 'text/plain') {
      bodyFormat = 'raw';
      warnings.push('Заполните текстовое тело запроса в свойствах ноды.');
    } else {
      warnings.push('Для указанного формата тела автоматическое заполнение недоступно.');
    }
  }
  return { query: query.length ? JSON.stringify(query) : '', headers: headers.length ? JSON.stringify(Object.fromEntries(headers)) : '',
    body, bodyFormat, optionalParameters, warnings };
}
