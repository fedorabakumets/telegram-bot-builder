/**
 * @fileoverview Мутация удаления пользователя
 * @description Хук для удаления одного пользователя из базы данных
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { incompleteReset, userDeletionUrl, type DeleteUserTarget } from './user-deletion-scope';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/queryClient';

/**
 * Параметры хука useDeleteUser
 */
interface UseDeleteUserParams {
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
 * Хук для удаления пользователя
 * @param params - Параметры хука
 * @returns Мутация удаления пользователя
 */
export function useDeleteUser(params: UseDeleteUserParams) {
  const { projectId, selectedTokenId, refetchUsers, refetchStats } = params;
  const { toast } = useToast();
  const qClient = useQueryClient();

  return useMutation({
    /** При смене фильтра запрещаем выход за пределы активного бота. */
    mutationFn: async ({ userId, bot }: DeleteUserTarget) => {
      if (selectedTokenId != null && selectedTokenId !== bot) throw new Error('Изменился выбранный бот');
      return apiRequest('DELETE', userDeletionUrl(`/api/projects/${projectId}/users/${encodeURIComponent(userId)}`, bot));
    },
    onSuccess: (result, target) => {
      void qClient.invalidateQueries({ queryKey: ['infinite-users', projectId], refetchType: 'none' });
      refetchUsers();
      refetchStats();
      toast({
        title: target.bot === 'all' ? 'Пользователь удалён у всех ботов проекта' : 'Пользователь удалён у выбранного бота',
        ...(result?.invalidated === false ? { description: incompleteReset, variant: 'destructive' as const } : {}),
      });
    },
    onError: (error) => {
      console.error('User deletion failed:', error);
      toast({
        title: 'Ошибка удаления',
        description: 'Не удалось удалить пользователя. Обновите список и повторите попытку.',
        variant: 'destructive',
      });
    },
  });
}
