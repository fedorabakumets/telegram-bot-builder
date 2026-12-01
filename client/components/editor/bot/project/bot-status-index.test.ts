/** @fileoverview Индекс статусов сохраняет первое совпадение и корректные ограничения массового запуска. */
import { expect, it } from 'vitest';
import type { BotStatusResponse } from '../bot-types';
import { botStatusIndex, countIndexedOfflineBots } from './bot-status-index';

it('сохраняет первое совпадение по обоим ID, переиспользует снимок и принимает новое состояние', () => {
  const first: BotStatusResponse = { tokenId: 1, status: 'running', instance: { id: 1, projectId: 1, tokenId: 2, status: 'running', token: 'test', startedAt: new Date(0) } };
  const second: BotStatusResponse = { tokenId: 2, status: 'stopped', instance: null };
  const statuses = [first, second];
  const index = botStatusIndex(statuses);
  expect(index.get(1)).toBe(first); expect(index.get(2)).toBe(first);
  expect(botStatusIndex(statuses)).toBe(index);
  const updated = [{ ...first, status: 'stopped' as const }, second];
  expect(botStatusIndex(updated)).not.toBe(index);
  expect(botStatusIndex(updated).get(1)?.status).toBe('stopped');
});

it('не предлагает ожидающих запуска, запущенных и отключённых ботов как офлайн', () => {
  const states: BotStatusResponse['status'][] = ['requested', 'starting', 'running', 'stopped', 'error'];
  const statuses: BotStatusResponse[] = states.map((status, index) => ({ tokenId: index + 1, status, instance: null }));
  const tokens = statuses.map(status => ({ id: status.tokenId!, isActive: 1 }));
  expect(countIndexedOfflineBots(tokens, botStatusIndex(statuses))).toBe(2);
  expect(countIndexedOfflineBots(tokens.map(token => ({ ...token, isActive: 0 })), botStatusIndex(statuses))).toBe(0);
});
