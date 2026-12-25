/**
 * @fileoverview Функция рендеринга шаблона запуска бота
 * @module templates/main/main.renderer
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getTemplatesDir } from '../utils/get-templates-dir';
import type { MainTemplateParams } from './main.params';
import { mainParamsSchema } from './main.schema';
import { renderPartialTemplate } from '../template-renderer';

/** Одна реализация для снимков воркера и экспортируемого автономного Python-бота. */
let deletionSource: string | undefined;

/**
 * Генерация Python функции main() с валидацией параметров
 * @param params - Параметры запуска
 * @returns Сгенерированный Python код функции main
 *
 * @example
 * ```typescript
 * const code = generateMain({
 *   userDatabaseEnabled: true,
 * });
 * ```
 */
export function generateMain(params: MainTemplateParams): string {
  const validated = mainParamsSchema.parse({
    ...params,
    userDatabaseEnabled: params.userDatabaseEnabled ?? false,
  });
  /** Читаем при первом рендеринге, чтобы импорт модуля в редакторе не обращался к файлам. */
  deletionSource ??= readFileSync(resolve(getTemplatesDir(), '../../server/python/demand_variable_deletion.py'), 'utf8');
  return renderPartialTemplate('main/main.py.jinja2', { ...validated, deletionSource });
}
