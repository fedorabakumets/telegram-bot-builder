/** @fileoverview Подготовка переносимого JSON проекта с актуальными коллекциями API. */
import { apiRequest } from '@/queryClient';

/**
 * Добавляет коллекции в экспортируемый снимок, сохраняя локальные правки листов.
 * @param content - Полный JSON открытого сценария.
 * @param projectId - Проект, которому принадлежат ресурсы.
 * @returns Текст переносимого файла. Ошибка загрузки прерывает экспорт.
 */
export async function exportProjectJson(content: string, projectId: number): Promise<string> {
  const project = JSON.parse(content);
  if (!project || typeof project !== 'object' || Array.isArray(project)) {
    throw new Error('В JSON проекта ожидается объект с листами или узлами.');
  }
  const { apiCollections } = await apiRequest('GET', `/api/projects/${projectId}/api-collections/export`);
  if (!Array.isArray(apiCollections)) throw new Error('Не удалось получить коллекции проекта.');
  /** Полная оболочка проекта допускает старую копию коллекций внутри сценария. */
  const nested = project.name && project.data && typeof project.data === 'object'
    && Object.prototype.hasOwnProperty.call(project.data, 'apiCollections');
  if (!apiCollections.length && !nested && !Object.prototype.hasOwnProperty.call(project, 'apiCollections')) return content;
  if (nested) delete project.data.apiCollections;
  if (apiCollections.length) project.apiCollections = apiCollections;
  else delete project.apiCollections;
  return JSON.stringify(project, null, 2);
}
