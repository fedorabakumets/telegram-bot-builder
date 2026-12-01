/** @fileoverview Политика пустых проектов и таймеров не превращает ошибки runtime API в ежесекундные запросы. */
import { afterEach, expect, it, vi } from 'vitest';
import { botStatusRefetchInterval, combineBotTokenLoadState } from './bot-query-load-state';

afterEach(() => vi.useRealTimers());

it('первое ожидание отличается от подтверждённого пустого списка и ошибки токенов', () => {
  expect(combineBotTokenLoadState([
    { isError: false }, { data: [], isError: false }, { isError: true }, { data: [], isError: true },
  ]).statusEnabled).toEqual([false, false, true, true]);
});

it('не опрашивает API каждую секунду после первой ошибки или просроченного успешного ответа', () => {
  vi.useFakeTimers(); vi.setSystemTime(100000);
  expect(botStatusRefetchInterval({ state: { dataUpdatedAt: 0, status: 'error' } })).toBe(15000);
  expect(botStatusRefetchInterval({ state: { dataUpdatedAt: 0 } })).toBe(15000);
  expect(botStatusRefetchInterval({ state: { dataUpdatedAt: 70000, status: 'error' } })).toBe(15000);
  expect(botStatusRefetchInterval({ state: { dataUpdatedAt: 86000, status: 'error' } })).toBe(15000);
  expect(botStatusRefetchInterval({ state: { dataUpdatedAt: 70000, status: 'success' } })).toBe(15000);
});

it('таймеры свежего общего снимка используют одну границу следующего обновления', () => {
  vi.useFakeTimers(); vi.setSystemTime(100000);
  const first = botStatusRefetchInterval({ state: { dataUpdatedAt: 99000, status: 'success' } });
  vi.setSystemTime(105000);
  const second = botStatusRefetchInterval({ state: { dataUpdatedAt: 99000, status: 'success' } });
  expect(100000 + first).toBe(105000 + second);
});
