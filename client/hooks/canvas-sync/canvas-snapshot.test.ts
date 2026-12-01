/** @fileoverview Проверки ленивого сравнения и единственного обхода данных при кодировании пакета холста. */
import { afterEach, expect, it, vi } from 'vitest';
import type { BotDataWithSheets } from '@shared/schema';
import type { CanvasSyncMessage } from '@shared/canvas-sync/canvas-sync-message';
import { canvasSnapshotPayload, sameCanvasSnapshot, encodeCanvasSyncMessage } from './canvas-snapshot';

afterEach(() => vi.restoreAllMocks());

it('не сериализует одинаковую ссылку или снимок другого проекта ради проверки равенства', () => {
  const data = { sheets: [] } as unknown as BotDataWithSheets;
  const stringify = vi.spyOn(JSON, 'stringify');
  expect(sameCanvasSnapshot({ projectId: 1, data }, { projectId: 1, data })).toBe(true);
  expect(sameCanvasSnapshot({ projectId: 1, data }, { projectId: 2, data })).toBe(false);
  expect(stringify).not.toHaveBeenCalled();
});

it('кэширует строковое представление при сравнении разных ссылок одинакового снимка', () => {
  const previous = { projectId: 1, data: { sheets: [] } as unknown as BotDataWithSheets };
  const next = { projectId: 1, data: { sheets: [] } as unknown as BotDataWithSheets };
  const stringify = vi.spyOn(JSON, 'stringify');
  expect(sameCanvasSnapshot(previous, next)).toBe(true);
  expect(sameCanvasSnapshot(previous, next)).toBe(true);
  expect(stringify).toHaveBeenCalledTimes(2);
});

it('кодирует совместимый пакет без повторного обхода большого поля data', () => {
  const data = { sheets: [], activeSheetId: 'проект с "кавычками"' } as unknown as BotDataWithSheets;
  const snapshot = { projectId: 1, data };
  const message: CanvasSyncMessage = { type: 'canvas-sync', projectId: 1, timestamp: 120,
    tabId: 'tab', actor: { kind: 'guest', id: 'guest', displayName: 'Гость' }, data };
  const stringify = vi.spyOn(JSON, 'stringify');
  const payload = canvasSnapshotPayload(snapshot);
  const packet = encodeCanvasSyncMessage(message, payload);
  expect(JSON.parse(packet)).toEqual(message);
  expect(stringify.mock.calls.filter(([value]) => value === data)).toHaveLength(1);
  expect(stringify.mock.calls.some(([value]) => value === message)).toBe(false);
});
