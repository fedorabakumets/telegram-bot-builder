/** @fileoverview Подсчёт доставок для выбора аудитории и подтверждения рассылки. */
import type { NewBroadcastFormData } from '../types';
import type { AudiencePerBot } from '../hooks/use-audience-preview';
import { isRetryAudienceReady } from './validate-retry-audience';

/**
 * Учитывает каждый чат один раз на бота, как очередь отправки.
 * @param form - Выбор пользователя
 * @param count - Сумма личных доставок
 * @param perBot - Личные доставки каждого бота
 * @returns Итоговые счётчики и нагрузка самого занятого бота
 */
export function broadcastTotals(form: NewBroadcastFormData, count: number,
  perBot: readonly AudiencePerBot[]) {
  const tokens = new Set(form.tokenIds);
  if (!tokens.size || (form.filters.audienceType === 'retry' && !isRetryAudienceReady(form))) {
    return { recipientCount: 0, groupsCount: 0, slowestBotCount: 0 };
  }
  const users = new Map(perBot.map(item => [item.tokenId, item.count]));
  let groupsCount = 0;
  let maximum = 0;
  for (const id of tokens) {
    const groups = form.groupsByTokenId?.[id] ?? form.filters.groupIds ?? [];
    const size = new Set(groups.map(group => group.trim()).filter(Boolean)).size;
    groupsCount += size;
    maximum = Math.max(maximum, (users.get(id) ?? 0) + size);
  }
  const recipientCount = count + groupsCount;
  return { recipientCount, groupsCount, slowestBotCount: perBot.length ? maximum : recipientCount };
}
