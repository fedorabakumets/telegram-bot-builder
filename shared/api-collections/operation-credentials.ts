/** @fileoverview Распознавание входных полей для учётных данных по описанию OpenAPI. */
import { dereference, isObject, type Fields } from './parser-tree';
import { parameterKey } from './operation-fields';

/** Зарезервированные и распространённые имена параметров с учётными данными. */
export const sensitiveName = /(?:token|secret|password|passwd|authorization|credential|signature|api.?key|^key$)/i;

/**
 * Читает имена API-ключей из локального документа, в том числе через ссылки на схемы.
 * @param root - Документ коллекции.
 * @returns Имена для очистки исходного документа и пары расположение–имя для карточки.
 */
export function credentialParameters(root: Fields) {
  const names = new Set<string>();
  const keys = new Set<string>();
  if (isObject(root.components) && isObject(root.components.securitySchemes)) {
    for (const raw of Object.values(root.components.securitySchemes)) {
      if (!isObject(raw)) continue;
      const scheme = dereference(root, raw, '/components/securitySchemes');
      if (typeof scheme.name !== 'string') continue;
      names.add(scheme.name.toLowerCase());
      if (scheme.type === 'apiKey' && typeof scheme.in === 'string') keys.add(parameterKey(scheme.in, scheme.name));
    }
  }
  return { names, keys };
}
