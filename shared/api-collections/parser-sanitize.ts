/** @fileoverview Безопасное сохраняемое представление OpenAPI и проверка адресов серверов. */
import { childPointer, invalid, isObject, objectAt, type Fields } from './parser-tree';
import { checkUrlTemplate } from './parser-url';
import { credentialParameters, sensitiveName } from './operation-credentials';
import { privateLocations } from './schema-privacy';
import { privateEnumName, privateEnumString } from './enum-privacy';
import { scalarOperationExample } from './operation-example';
import { VISIBLE_FIELDS_EXTENSION } from './operation-fields';
import { restoreOperationVisibility } from './operation-visibility';
import { safeOperationDocumentationUrl } from './operation-documentation';

/** В этих словарях ключи задаёт автор API: например, у схемы может быть свойство с именем default. */
const namedMaps = new Set([
  'paths', 'pathItems', 'schemas', '$defs', 'definitions', 'properties', 'patternProperties',
  'dependentSchemas', 'responses', 'headers', 'content', 'securitySchemes', 'parameters',
  'requestBodies', 'links', 'callbacks', 'webhooks', 'variables', 'encoding', 'mapping', 'scopes',
]);

/** Проверяет шаблон адреса, сохраняя переменные и относительные пути без посещения самого адреса. */
function serverAddress(value: unknown, pointer: string, credentialNames: Set<string>): string {
  if (typeof value !== 'string' || !value.trim()) invalid('Укажите шаблон адреса сервера.', pointer);
  checkUrlTemplate(value, pointer);
  let url: URL;
  try {
    url = new URL(value.replace(/\{[^{}]+\}/g, 'placeholder'), 'https://collection.invalid/');
  } catch {
    invalid('Некорректный адрес сервера.', pointer);
  }
  if (!['http:', 'https:'].includes(url.protocol)) invalid('Поддерживаются HTTP и HTTPS.', pointer);
  if (url.username || url.password) {
    invalid('Уберите учётные данные из адреса сервера и используйте шаблон.', pointer);
  }
  // Значения в фигурных скобках остаются шаблонами и не считаются встроенным секретом.
  const query = value.split('?')[1]?.split('#')[0];
  for (const [name, val] of new URLSearchParams(query)) {
    if ((sensitiveName.test(name) || credentialNames.has(name.toLowerCase())) && val && !/^\{[^{}]+\}$/.test(val)) {
      invalid('Уберите значение ключа из адреса сервера и используйте шаблон.', pointer);
    }
  }
  return value;
}

/** Убирает умолчания и сохраняет ограниченные публичные примеры входных полей. */
export function sanitizeDocument(root: Fields, servers: Set<string>): Fields {
  const credentialNames = credentialParameters(root).names;
  const isPrivate = privateLocations(root, credentialNames);
  const annotated = new Map<Fields, Fields[]>();
  /** Копирует только собственные поля в словари без прототипа, отмечая контекст ключей OpenAPI. */
  function copy(value: unknown, path: string, dictionary = false, inServer = false, sensitive = false): unknown {
    if (Array.isArray(value)) return value.map((item, index) => copy(item, path + '/' + index, false, false, sensitive));
    if (!isObject(value)) return value;
    const result: Fields = Object.create(null);
    const secret = sensitive || isPrivate(value) || value.format === 'password' || value.writeOnly === true ||
      (typeof value.name === 'string' && (sensitiveName.test(value.name) || credentialNames.has(value.name.toLowerCase())));
    const example = !dictionary && !secret && !path.includes('/responses/') &&
      (typeof value.type === 'string' || typeof value.in === 'string') &&
      !(typeof value.name === 'string' && privateEnumName(value.name)) ? scalarOperationExample(value) : undefined;
    if (example !== undefined) result.example = example;
    for (const [key, child] of Object.entries(value)) {
      if (!dictionary && key === 'externalDocs') {
        if (isObject(child)) {
          const url = safeOperationDocumentationUrl(child.url, credentialNames);
          if (url) result[key] = { url, ...(typeof child.description === 'string' && { description: child.description }) };
        }
        continue;
      }
      if (!dictionary && ['example', 'examples', 'default'].includes(key)) continue;
      if (!dictionary && secret && ['enum', 'const', 'value'].includes(key)) continue;
      if (!dictionary && key === 'enum' && Array.isArray(child) && child.some(item => typeof item === 'string' && privateEnumString(item))) continue;
      if (!dictionary && key === 'const' && typeof child === 'string' && privateEnumString(child)) continue;
      if (!dictionary && key.startsWith('x-') && key !== 'x-telegram-type') {
        if (key === VISIBLE_FIELDS_EXTENSION) {
          const copies = annotated.get(value);
          if (copies) copies.push(result);
          else annotated.set(value, [result]);
        }
        continue;
      }
      const childPath = childPointer(path, key);
      if (!dictionary && key === 'security' && Array.isArray(child)) {
        result[key] = child.map((entry, index) => copy(entry, childPath + '/' + index, true));
      } else if (!dictionary && key === 'servers') {
        if (!Array.isArray(child)) invalid('Ожидается список серверов OpenAPI.', childPath);
        result[key] = child.map((entry, index) => {
          const itemPath = childPath + '/' + index;
          const server = objectAt(entry, itemPath);
          servers.add(serverAddress(server.url, itemPath + '/url', credentialNames));
          return copy(server, itemPath, false, true);
        });
      } else if (inServer && key === 'variables' && isObject(child)) {
        const variables: Fields = Object.create(null);
        for (const [name, variable] of Object.entries(child)) {
          // Шаблон остаётся однофайловым OpenAPI с обязательным пустым значением переменной.
          const settings = objectAt(variable, childPointer(childPath, name));
          variables[name] = typeof settings.description === 'string' ? { description: settings.description, default: '' } : { default: '' };
        }
        result[key] = variables;
      } else {
        const fieldMap = !dictionary && namedMaps.has(key) && isObject(child);
        result[key] = copy(child, childPath, fieldMap, false, secret || (dictionary && sensitiveName.test(key)) ||
          (dictionary && path.endsWith('/properties') && privateEnumName(key)));
      }
    }
    return result;
  }
  const document = copy(root, '') as Fields;
  restoreOperationVisibility(root, annotated);
  return document;
}
