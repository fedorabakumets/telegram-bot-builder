/** @fileoverview Настройки одной операции для редактора HTTP-запроса по очищенному документу коллекции. */
import { readOperationParameters } from './parser-operations';
import { credentialParameters } from './operation-credentials';
import { normalizeVisibleFields, parameterKey, VISIBLE_FIELDS_EXTENSION } from './operation-fields';
import { privateSchema, privacyBudget } from './schema-privacy';
import { childPointer, dereference, isObject, owns, type Fields } from './parser-tree';
import { bodyGuide, descriptionBudget, operationField } from './operation-schema';
import { mediaSchema, preferredMedia } from './operation-media';
import { operationSuccessResponse } from './operation-success-response';
import { operationResponseStatuses } from './operation-response-statuses';
import { operationResponseDescriptions } from './operation-response-descriptions';
import { parameterValueGuide } from './operation-parameter-values';
import { operationResponseFieldDescriptions } from './operation-response-fields';
import { operationServers } from './operation-servers';
import { safeOperationDocumentationUrl } from './operation-documentation';
import { HTTP_REQUEST_METHODS, type OperationParameter, type OperationRequestBody, type OperationTemplate } from './types';

/**
 * Извлекает метаданные тела для редактора запроса.
 * @param root - Очищенный документ.
 * @param value - Объявление тела или локальная ссылка.
 * @param pointer - Место описания операции.
 * @param hintFor - Общий бюджет пояснений для выводимой операции.
 * @returns Форматы и поля тела без примеров и значений авторизации.
 */
function requestBody(root: Fields, value: unknown, pointer: string, hintFor: ReturnType<typeof descriptionBudget>): OperationRequestBody {
  const body = dereference(root, value, pointer + '/requestBody', true);
  const content = isObject(body.content) ? body.content : {};
  const mediaTypes = Object.keys(content);
  const mediaType = preferredMedia(mediaTypes);
  return { required: body.required === true, mediaTypes, ...(mediaType && { mediaType }),
    ...bodyGuide(root, mediaSchema(content, mediaType), hintFor, body.description) };
}

/**
 * Строит описание выбранной операции, сохраняя порядок серверов и параметров.
 * @param document - Очищенный однофайловый документ сохранённой коллекции.
 * @param path - Точный путь из раздела paths.
 * @param method - HTTP-метод в любом регистре.
 * @returns Шаблон для HTTP-ноды либо null, если операция отсутствует.
 */
export function resolveOperationTemplate(document: Fields, path: string, method: string): OperationTemplate | null {
  const verb = method.toUpperCase();
  if (!HTTP_REQUEST_METHODS.some(name => name === verb) || !path.startsWith('/') || !isObject(document.paths) || !owns(document.paths, path)) return null;
  const pointer = childPointer('/paths', path);
  const item = dereference(document, document.paths[path], pointer);
  const key = method.toLowerCase();
  const op = item[key];
  if (!owns(item, key) || !isObject(op)) return null;
  const serverList = op.servers ?? item.servers ?? document.servers;
  const parameters: OperationParameter[] = [];
  const hintFor = descriptionBudget();
  const credentials = credentialParameters(document);
  const spend = privacyBudget();
  const guideValues = parameterValueGuide(document);
  for (const param of readOperationParameters(document, path, key)) {
    const location = param.in;
    if (location !== 'path' && location !== 'query' && location !== 'header' && location !== 'cookie') continue;
    const content = isObject(param.content) ? param.content : {};
    const media = preferredMedia(Object.keys(content));
    const schema = param.schema ?? mediaSchema(content, media);
    const field = operationField(document, String(param.name), schema, location === 'path' || param.required === true, hintFor, param);
    if (field) {
      if (credentials.keys.has(parameterKey(location, field.name)) || privateSchema(document, schema, spend)) {
        field.sensitive = true;
        delete field.example;
      }
      const parameter: OperationParameter = { ...field, in: location };
      guideValues(parameter, schema, param.schema === undefined && !!media && /^(?:application\/json|[^;/]+\/[^;]+\+json)(?:\s*;|$)/i.test(media));
      parameters.push(parameter);
    }
  }
  const template: OperationTemplate = { method: verb, path, parameters, ...operationServers(serverList, parameters, hintFor) };
  if (isObject(op.externalDocs)) {
    const url = safeOperationDocumentationUrl(op.externalDocs.url, credentials.names);
    if (url) {
      template.documentationUrl = url;
      const description = hintFor(op.externalDocs.description);
      if (description?.trim()) template.documentationDescription = description;
    }
  }
  if (owns(op, VISIBLE_FIELDS_EXTENSION)) {
    const selected = normalizeVisibleFields(op[VISIBLE_FIELDS_EXTENSION], parameters);
    const keys = new Set(selected.map(field => parameterKey(field.in, field.name)));
    for (const field of parameters) if (keys.has(parameterKey(field.in, field.name))) field.showInitially = true;
  }
  if (typeof op.operationId === 'string' && op.operationId.trim()) template.operationId = op.operationId.trim();
  if (typeof op.summary === 'string' && op.summary.trim()) template.summary = op.summary.trim();
  if (op.requestBody !== undefined) template.requestBody = requestBody(document, op.requestBody, pointer + '/' + key, hintFor);
  const statuses = operationResponseStatuses(op.responses);
  if (statuses.length) template.responseStatuses = statuses;
  const descriptions = operationResponseDescriptions(document, op.responses, statuses);
  if (descriptions) template.responseDescriptions = descriptions;
  const fieldDescriptions = operationResponseFieldDescriptions(document, op.responses, statuses);
  if (fieldDescriptions) template.responseFieldDescriptions = fieldDescriptions;
  const response = operationSuccessResponse(document, op.responses, verb, statuses);
  if (response) template.successResponse = response;
  return template;
}
