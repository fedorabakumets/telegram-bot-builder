/** @fileoverview Генерация явно выбранного файла без фоновой сериализации сценария в React. */
import { apiRequest } from '@/queryClient';
import type { CodeFormat, CodeGenerationInput } from './code-generation-input';

/**
 * Нормализует имя файла из названия проекта.
 * @param name - Название проекта.
 * @returns Безопасное имя экспортируемого файла.
 */
function normalizeFileName(name: string): string {
  return name.toLowerCase().trim().replace(/[^\p{L}\p{N}_\s-]/gu, '')
    .replace(/\s+/g, '_').replace(/_{2,}/g, '_').replace(/^-+|-+$/g, '') || 'bot';
}

/**
 * Объединяет листы для совместимого локального Python-генератора.
 * @param data - Исходная одно- или многолистовая структура.
 * @returns Сценарий с общим списком нод.
 */
function convertToSimple(data: any) {
  if (data.nodes) return data;
  return { nodes: Array.isArray(data.sheets) ? data.sheets.flatMap((sheet: any) => sheet.nodes ?? []) : [] };
}

/**
 * Создаёт содержимое только запрошенного формата на переданном снимке данных.
 * @param input - Неизменяемые данные одного запуска.
 * @param format - Формат выбранного файла.
 * @returns Содержимое файла либо понятная ошибка генерации.
 */
export async function generateCodeContent(input: CodeGenerationInput, format: CodeFormat): Promise<string> {
  const { botData, projectName, userDatabaseEnabled, projectId, mode, defaultToken, defaultAdminIds, customEnvVars } = input;
  try {
    if (format === 'json') return JSON.stringify(botData, null, 2);
    if (format === 'python' && mode === 'server' && projectId) {
      const data = await apiRequest('POST', `/api/projects/${projectId}/generate`, { userDatabaseEnabled, enableLogging: false });
      return data.code;
    }
    let generator;
    try { generator = await import('@lib/bot-generator'); } catch (error) {
      if (format === 'python' && mode === 'client') return '# Ошибка генерации\n# Модуль генератора недоступен в браузере';
      throw error;
    }
    switch (format) {
      case 'python':
        return mode === 'client' ? generator.generatePythonCode(convertToSimple(botData), {
          botName: projectName, groups: [], userDatabaseEnabled, projectId, enableGroupHandlers: false, enableLogging: false,
        }) : '';
      case 'requirements': return generator.generateRequirementsTxt();
      case 'readme': return generator.generateReadme(botData, projectName, projectId || undefined, undefined, normalizeFileName(projectName));
      case 'dockerfile': return generator.generateDockerfile();
      case 'env': return generator.generateEnvFile(defaultToken, defaultAdminIds, projectId || 1, 'WARNING',
        'redis://localhost:6379', null, null, false, false, 0, customEnvVars.map(({ key, value }) => ({ key, value })));
      default: return '';
    }
  } catch (error) {
    return `# Ошибка генерации\n# ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`;
  }
}
