/** @fileoverview Ссылочный снимок исходных данных ленивого генератора без сериализации сценария. */
import type { BotData } from '@shared/schema';

/** Поддерживаемые форматы экспортируемых файлов. */
export type CodeFormat = 'python' | 'json' | 'requirements' | 'readme' | 'dockerfile' | 'env';
/** Выбор локальной генерации или серверного API. */
export type CodeGeneratorMode = 'client' | 'server';
/** Содержимое файлов, уже открытых пользователем. */
export type CodeGeneratorState = Record<CodeFormat, string>;

/** Исходные данные одного запуска генерации. */
export interface CodeGenerationInput {
  /** Неизменяемый снимок сценария с актуальными координатами. */
  botData: BotData;
  /** Название экспортируемого проекта. */
  projectName: string;
  /** Признак включённой пользовательской базы данных. */
  userDatabaseEnabled: boolean;
  /** Идентификатор проекта либо отсутствие выбора. */
  projectId: number | null;
  /** Место выполнения генератора. */
  mode: CodeGeneratorMode;
  /** Токен для формата окружения. */
  defaultToken: string;
  /** Список администраторов для формата окружения. */
  defaultAdminIds: string;
  /** Неизменяемый список пользовательских переменных окружения. */
  customEnvVars: Array<{ /** Имя переменной. */ key: string; /** Значение переменной. */ value: string }>;
}

/**
 * Сравнивает неизменяемые ссылки и скалярные настройки без обхода содержимого сценария.
 * @param previous - Предыдущий снимок либо ещё не запрошенный кэш.
 * @param current - Актуальные исходные данные.
 * @returns Совпадение всех входов генерации.
 */
export function sameCodeGenerationInput(previous: CodeGenerationInput | null, current: CodeGenerationInput): boolean {
  return !!previous && previous.botData === current.botData && previous.projectName === current.projectName
    && previous.userDatabaseEnabled === current.userDatabaseEnabled && previous.projectId === current.projectId
    && previous.mode === current.mode && previous.defaultToken === current.defaultToken
    && previous.defaultAdminIds === current.defaultAdminIds && previous.customEnvVars === current.customEnvVars;
}

/** @returns Пустой кэш экспортируемых файлов без чтения сценария. */
export function emptyCodeContent(): CodeGeneratorState {
  return { python: '', json: '', requirements: '', readme: '', dockerfile: '', env: '' };
}
