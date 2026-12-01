/** @fileoverview Настоящий входящий canvas-sync, загрузка узлов и URL сохраняют локально выбранный действующий лист. */
import { useEffect, useState } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { botDataWithSheetsSchema, type BotDataWithSheets } from '@shared/schema';
import { useCanvasSync } from '@/hooks/use-canvas-sync';
import { CanvasTestChannel as Channel, installCanvasTestTransport } from '@/hooks/canvas-sync/canvas-sync-test-transport';
import { useBotEditor } from '@/components/editor/canvas/canvas/use-bot-editor';
import { getSheetIdFromUrl, syncEditorUrlParams } from '../utils/editor-url-params';
import { preserveLocalSheet } from './preserve-local-sheet';

/**
 * Создаёт ревизию с независимым содержимым обоих листов и активным листом другого клиента.
 * @param activeSheetId - Серверный выбор другого клиента.
 * @param ids - Листы, оставшиеся в удалённом проекте.
 * @param label - Отличимый текст загруженной ревизии.
 * @returns Полный проверенный схемой проект.
 */
function project(activeSheetId = 'markets', ids = ['forums', 'markets'], label = 'Начальный'): BotDataWithSheets {
  return botDataWithSheetsSchema.parse({ version: 2, activeSheetId, sheets: ids.map(id => ({
    id, name: id, nodes: [{ id: `${id}-node`, type: 'message', position: { x: 120.25, y: 80.5 },
      data: { messageText: `${label}:${id}`, buttons: [] } }],
  })) });
}

beforeEach(() => { vi.useFakeTimers(); installCanvasTestTransport(); });
afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); window.history.replaceState({}, '', '/'); });

/**
 * Соединяет действующий транспорт, реальный хук узлов и URL-эффект через production-helper remote-применения.
 * @param urlSheet - Исходный query-параметр.
 * @param localSheet - Открытый лист текущего редактора.
 * @returns Текущий редактор и доставка настоящего remote-пакета.
 */
function fixture(urlSheet = 'forums', localSheet = 'forums') {
  window.history.replaceState({}, '', `/editor/12?sheet=${urlSheet}&tab=editor&bot=9`);
  const initial = project(localSheet);
  const hook = renderHook(() => {
    const [data, setData] = useState(initial);
    const editor = useBotEditor({ nodes: initial.sheets.find(sheet => sheet.id === localSheet)!.nodes }, `12:${data.activeSheetId}`);
    /** Применяет один согласованный выбор к панели листов и загруженному массиву узлов. */
    const apply = (incoming: BotDataWithSheets) => {
      const next = preserveLocalSheet(incoming, getSheetIdFromUrl() ?? undefined, data.activeSheetId);
      setData(next);
      editor.setBotData({ nodes: next.sheets.find(sheet => sheet.id === next.activeSheetId)?.nodes ?? [] }, undefined, undefined, true, true);
    };
    useCanvasSync({ projectId: 12, savedRevision: 10, botDataWithSheets: data, onRemoteUpdate: apply });
    /** Загруженный пустой проект удаляет прежний sheet query; начальная незагруженная страница здесь не монтируется. */
    useEffect(() => { syncEditorUrlParams({ sheet: data.activeSheetId ?? null }); }, [data.activeSheetId]);
    return { data, editor, apply };
  });
  return { ...hook,
    /** Доставляет подтверждённый снимок через production-проверки revision/order. */
    receive: (data: BotDataWithSheets, revision = 11) => act(() => Channel.instances[0].receive({
      type: 'canvas-sync', projectId: 12, tabId: 'other-tab', revision, timestamp: revision, data,
    })),
  };
}

it('удалённая новая ревизия с чужим activeSheet не меняет действующий URL и загружает обновлённые узлы его листа', () => {
  const view = fixture();
  const incoming = project('markets', undefined, 'Ревизия11');
  const original = structuredClone(incoming);
  view.receive(incoming);
  expect(view.result.current.data.activeSheetId).toBe('forums');
  expect(getSheetIdFromUrl()).toBe('forums');
  expect(view.result.current.editor.nodes[0].data.messageText).toBe('Ревизия11:forums');
  expect(view.result.current.data.sheets[1].nodes[0].data.messageText).toBe('Ревизия11:markets');
  expect(incoming).toEqual(original);
  expect(new URL(window.location.href).searchParams.get('bot')).toBe('9');
  act(() => vi.advanceTimersByTime(1000));
  expect(Channel.instances[0].postMessage).not.toHaveBeenCalled();
});

it('действующий локальный выбор выигрывает гонку URL-эффекта; после удаления локального листа используется действующий URL', () => {
  const view = fixture('forums', 'markets');
  window.history.replaceState({}, '', '/editor/12?sheet=forums');
  view.receive(project('forums', undefined, 'Локальный'));
  expect(view.result.current.data.activeSheetId).toBe('markets');
  expect(view.result.current.editor.nodes[0].id).toBe('markets-node');
  view.receive(project('archive', ['forums', 'archive'], 'ПоURL'), 12);
  expect(view.result.current.data.activeSheetId).toBe('forums');
  expect(getSheetIdFromUrl()).toBe('forums');
  expect(view.result.current.editor.nodes[0].data.messageText).toBe('ПоURL:forums');
});

it('реальное удаление выбранного листа переключает узлы и URL на существующий серверный, затем на первый лист', () => {
  const view = fixture();
  view.receive(project('markets', ['markets'], 'Послеудаления'));
  expect(view.result.current.data.activeSheetId).toBe('markets');
  expect(getSheetIdFromUrl()).toBe('markets');
  expect(view.result.current.editor.nodes.map(node => node.id)).toEqual(['markets-node']);
  view.receive(project('missing', ['archive'], 'Fallback'), 12);
  expect(view.result.current.data.activeSheetId).toBe('archive');
  expect(getSheetIdFromUrl()).toBe('archive');
  expect(view.result.current.editor.nodes.map(node => node.id)).toEqual(['archive-node']);
  expect(view.result.current.editor.canUndo).toBe(false);
  view.receive(project('missing', []), 13);
  expect(view.result.current.data.activeSheetId).toBeUndefined();
  expect(view.result.current.editor.nodes).toEqual([]);
  expect(getSheetIdFromUrl()).toBeNull();
});

it('пока проект не загружен, deep-link остаётся; первая загрузка пустого проекта очищает его даже при undefined activeId', () => {
  window.history.replaceState({}, '', '/editor/12?sheet=forums');
  const view = renderHook(() => {
    const [data, setData] = useState<BotDataWithSheets | null>(null);
    const loaded = !!data; const activeId = data?.activeSheetId;
    /** Отличает незагруженную страницу от уже загруженного проекта без листов. */
    useEffect(() => { if (loaded) syncEditorUrlParams({ sheet: activeId ?? null }); }, [loaded, activeId]);
    return setData;
  });
  expect(getSheetIdFromUrl()).toBe('forums');
  act(() => view.result.current(botDataWithSheetsSchema.parse({ sheets: [] })));
  expect(getSheetIdFromUrl()).toBeNull();
});
