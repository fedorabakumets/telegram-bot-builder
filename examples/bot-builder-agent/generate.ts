/** @fileoverview Генерация полного Python-бота штатным генератором из экспортированного графа. */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePythonCode } from '../../lib/bot-generator';
import { botDataWithSheetsSchema, type BotDataWithSheets } from '../../shared/schema/tables/bot-sheets';

/** Каталог проекта вне зависимости от рабочей директории запуска. */
export const agentRoot = fileURLToPath(new URL('.', import.meta.url));

/**
 * Проверяет файл проекта перед генерацией без удаления дополнительных полей конструктора.
 * @returns Исходный граф со всеми листами
 */
export function readAgentProject(): BotDataWithSheets {
  const raw = JSON.parse(readFileSync(resolve(agentRoot, 'project.json'), 'utf8'));
  botDataWithSheetsSchema.parse(raw);
  return raw;
}

/**
 * Записывает бот с включённым хранилищем пользователей.
 * @param destination - Путь для bot.py
 * @param projectId - Положительный ID проекта для подключения к хранилищу
 * @returns Текст сгенерированного модуля
 */
export function generateAgent(destination: string, projectId: number) {
  if (!Number.isSafeInteger(projectId) || projectId <= 0) throw new Error('Передайте положительный ID проекта после пути к bot.py или задайте PROJECT_ID');
  const code = generatePythonCode(readAgentProject(), {
    botName: 'BotBuilderAgent', userDatabaseEnabled: true, projectId,
  });
  /** Переносимый файл никогда не обращается к исходному проекту при пропущенном ID. */
  const portable = code.replace(`PROJECT_ID = int(os.getenv("PROJECT_ID", "${projectId}"))`, 'PROJECT_ID = int(os.environ["PROJECT_ID"])');
  if (portable === code) throw new Error('Проверьте привязку проекта в шаблоне конфигурации');
  writeFileSync(destination, portable, 'utf8');
  return portable;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const destination = resolve(process.argv[2] || resolve(agentRoot, 'bot.py'));
  if (!destination.endsWith('.py')) throw new Error('Укажите путь к выходному файлу .py');
  generateAgent(destination, Number(process.argv[3] ?? process.env.PROJECT_ID ?? 0));
  console.log('Бот сгенерирован:', destination);
}
