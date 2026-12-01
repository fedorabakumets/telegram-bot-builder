/** @fileoverview Ленивый генератор файлов бота без сериализации сценария при рендере редактора. */
import type { BotData } from '@shared/schema';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/queryClient';
import { useLazyCodeCache } from './use-lazy-code-cache';
import type { CodeGenerationInput, CodeGeneratorMode } from './code-generation-input';
export type { CodeFormat, CodeGeneratorMode } from './code-generation-input';

/** Стабильный пустой список не инвалидирует кэш при каждом рендере. */
const EMPTY_ENV_VARS: CodeGenerationInput['customEnvVars'] = [];

/** Параметры ленивого генератора файлов. */
interface UseCodeGeneratorOptions {
  /** Неизменяемые данные сценария. */
  botData: BotData;
  /** Название экспортируемого проекта. */
  projectName: string;
  /** Включена ли база данных пользователей. */
  userDatabaseEnabled?: boolean;
  /** Идентификатор проекта. */
  projectId?: number | null;
  /** Локальная генерация либо серверный API. */
  mode?: CodeGeneratorMode;
  /** Разрешена ли загрузка для реально видимой области кода. */
  enabled?: boolean;
}

/**
 * Запрашивает метаданные видимого генератора и сохраняет ссылки на актуальный сценарий.
 * @param options - Настройки проекта и видимости области кода.
 * @returns Файлы, состояние загрузки и стабильные методы явной генерации.
 */
export function useCodeGenerator({ botData, projectName, userDatabaseEnabled = false,
  projectId = null, mode = 'server', enabled = true }: UseCodeGeneratorOptions) {
  const { data: tokenData } = useQuery({
    queryKey: [`/api/projects/${projectId}/tokens/first`],
    queryFn: ({ signal }) => apiRequest('GET', `/api/projects/${projectId}/tokens/first`, undefined, { signal }),
    enabled: enabled && !!projectId,
    staleTime: 60000,
  });
  const { data: adminIdsData } = useQuery({
    queryKey: [`/api/projects/${projectId}/admin-ids`],
    queryFn: ({ signal }) => apiRequest('GET', `/api/projects/${projectId}/admin-ids`, undefined, { signal }),
    enabled: enabled && !!projectId,
    staleTime: 60000,
  });
  const { data: envVarsData } = useQuery({
    queryKey: [`/api/projects/${projectId}/tokens/${tokenData?.id}/env-variables`],
    queryFn: ({ signal }) => apiRequest('GET', `/api/projects/${projectId}/tokens/${tokenData!.id}/env-variables`, undefined, { signal }),
    enabled: enabled && !!projectId && typeof tokenData?.id === 'number',
    staleTime: 60000,
  });
  return useLazyCodeCache({
    botData, projectName, userDatabaseEnabled, projectId, mode,
    defaultToken: tokenData?.hasToken && tokenData?.token ? tokenData.token : 'YOUR_BOT_TOKEN_HERE',
    defaultAdminIds: adminIdsData?.adminIds || '123456789',
    customEnvVars: envVarsData?.items ?? EMPTY_ENV_VARS,
  }, enabled);
}
