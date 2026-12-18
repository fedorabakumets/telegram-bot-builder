/** @fileoverview Проверка подсчёта личных и групповых доставок мастера. */
import { expect, it } from 'vitest';
import type { NewBroadcastFormData } from '../types';
import { broadcastTotals } from './broadcast-totals';

/** Выбран один бот без дополнительных фильтров. */
const form: NewBroadcastFormData = {
  name: '', messageText: '', mediaUrls: [], tokenIds: [9], filters: { audienceType: 'all' },
};

it('прибавляет выбранные группы один раз к личным доставкам', () => {
  const ids = Array.from({ length: 11 }, (_, i) => String(-100 - i));
  expect(broadcastTotals({ ...form, groupsByTokenId: { 9: [...ids, '-100', ''], 8: ['-1'] } },
    336, [{ tokenId: 9, count: 336 }])).toEqual({ recipientCount: 347, groupsCount: 11, slowestBotCount: 347 });
});

it('считает длительность по самому загруженному боту с учётом его групп', () => {
  expect(broadcastTotals({ ...form, tokenIds: [8, 9], groupsByTokenId: { 9: ['-1', '-2'] } },
    9, [{ tokenId: 8, count: 5 }, { tokenId: 9, count: 4 }]))
    .toEqual({ recipientCount: 11, groupsCount: 2, slowestBotCount: 6 });
});

it('не разрешает повтор без проверенной аудитории', () => {
  expect(broadcastTotals({ ...form, filters: { audienceType: 'retry' }, groupsByTokenId: { 9: ['-1'] } },
    5, []).recipientCount).toBe(0);
});
