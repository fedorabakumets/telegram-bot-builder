/**
 * @fileoverview Мутация удаления всех пользователей
 * @description Хук для очистки базы пользователей по выбранному токену
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { incompleteReset, userDeletionUrl } from './user-deletion-scope';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/queryClient';

/**
 * Параметры хука useDeleteAllUsers
 */
interface UseDeleteAllUsersParams {
  /** Идентификатор проекта */
  projectId: number;
  /** Идентификатор выбранного токена бота */
  selectedTokenId?: number | null;
  /** Функция обновления списка пользователей */
  refetchUsers: () => void;
  /** Функция обновления статистики */
  refetchStats: () => void;
}

/**
 * Хук для удаления всех пользователей
 * @param params - Параметры хука
 * @returns Мутация удаления всех пользователей
 */
export function useDeleteAllUsers(params: UseDeleteAllUsersParams) {
  const { projectId, selectedTokenId, refetchUsers, refetchStats } = params;
  const { toast } = useToast();
  const qClient = useQueryClient();

  return useMutation({
    /** Область соответствует подтверждению в заголовке таблицы. */
    mutationFn: () => apiRequest('DELETE', userDeletionUrl(`/api/projects/${projectId}/users`, selectedTokenId ?? 'all')),
    onSuccess: (data) => {
      void qClient.invalidateQueries({ queryKey: ['infinite-users', projectId], refetchType: 'none' });
      refetchUsers();
      refetchStats();
      toast({
        title: `Удалено карточек: ${data.deletedUsers}. Удалено сообщений: ${data.deletedMessages}.`,
        ...(data.invalidated === false ? { description: incompleteReset, variant: 'destructive' as const } : {}),
      });
    },
    onError: (error) => {
      console.error('Bulk deletion failed:', error);
      toast({
        title: 'Ошибка очистки базы',
        description: 'Не удалось очистить базу данных. Проверьте консоль для подробностей.',
        variant: 'destructive',
      });
    },
  });
}
