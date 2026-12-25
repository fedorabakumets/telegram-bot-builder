/**
 * @fileoverview Тестовые данные для шаблона загрузки контента
 * @module templates/content/content.fixture
 */

import type { ContentTemplateParams } from './content.params';

/** Валидные параметры с интервалом по умолчанию */
export const validParams: ContentTemplateParams = {
  contentCache: true,
  projectId: 245,
  reloadIntervalSeconds: 60,
};

/** Валидные параметры с кастомным интервалом */
export const validParamsCustomInterval: ContentTemplateParams = {
  contentCache: true,
  projectId: 100,
  reloadIntervalSeconds: 30,
};
