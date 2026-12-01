/** @fileoverview Регрессии ленивой генерации без сериализации сценария при перемещении нод. */
import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { BotData } from '@shared/schema';
import { useQuery } from '@tanstack/react-query';
import { useCodeGenerator } from './use-code-generator';

vi.mock('@tanstack/react-query', () => ({ useQuery: vi.fn(() => ({ data: undefined })) }));
vi.mock('@/queryClient', () => ({ apiRequest: vi.fn(async () => ({ code: 'Код' })) }));

beforeEach(() => vi.clearAllMocks());

it('не сериализует сценарий на рендере и движениях даже у включённого генератора', async () => {
  const serialize = vi.fn(() => ({ nodes: [{ id: 'one', position: { x: 1, y: 2 } }] }));
  const data = { nodes: [], toJSON: serialize } as unknown as BotData;
  const { result, rerender } = renderHook(({ botData }) => useCodeGenerator({ botData, projectName: 'Проект' }), {
    initialProps: { botData: data },
  });
  const loadContent = result.current.loadContent;
  rerender({ botData: { ...data } });
  rerender({ botData: { ...data } });
  expect(result.current.loadContent).toBe(loadContent);
  expect(serialize).not.toHaveBeenCalled();
  await act(async () => { await result.current.loadContent('json'); });
  expect(serialize).toHaveBeenCalledTimes(1);
});

it('показывает новые координаты JSON только после явного запроса и использует кэш неизменного снимка', async () => {
  const first = { nodes: [{ id: 'one', position: { x: 1, y: 2 } }] } as unknown as BotData;
  const moved = { nodes: [{ id: 'one', position: { x: 50, y: 75 } }] } as unknown as BotData;
  const { result, rerender } = renderHook(({ botData }) => useCodeGenerator({ botData, projectName: 'Проект' }), {
    initialProps: { botData: first },
  });
  await act(async () => { await result.current.loadContent('json'); });
  expect(JSON.parse(result.current.codeContent.json).nodes[0].position.x).toBe(1);
  rerender({ botData: moved });
  await act(async () => { await result.current.loadContent('json'); });
  expect(JSON.parse(result.current.codeContent.json).nodes[0].position).toEqual({ x: 50, y: 75 });
  const cached = result.current.codeContent;
  await act(async () => { await result.current.loadContent('json'); });
  expect(result.current.codeContent).toBe(cached);
});

it('не загружает метаданные или файлы скрытой области', async () => {
  const serialize = vi.fn(() => ({ nodes: [] }));
  const data = { toJSON: serialize } as unknown as BotData;
  const { result } = renderHook(() => useCodeGenerator({ botData: data, projectName: 'Проект', projectId: 12, enabled: false }));
  expect(vi.mocked(useQuery).mock.calls.every(([options]) => options.enabled === false)).toBe(true);
  await act(async () => { await result.current.loadContent('json', true); });
  expect(serialize).not.toHaveBeenCalled();
  expect(result.current.codeContent.json).toBe('');
});
