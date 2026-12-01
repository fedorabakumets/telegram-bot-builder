/** @fileoverview Проверки ленивого подключения кода и актуального снимка при повторном открытии. */
import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { BotData } from '@shared/schema';
import { isCodeWorkspaceVisible, useCodeWorkspaceActivity } from './use-code-workspace-activity';

/** Скрытое представление кода при открытом редакторе схемы. */
const hidden = {
  currentTab: 'editor', useFlexibleLayout: true, codePanelVisible: false, codeEditorVisible: false,
  elements: [{ type: 'canvas', visible: true }, { type: 'code', visible: false }],
};

it('не передаёт скрытому генератору изменения проекта и сразу берёт последний снимок при открытии', () => {
  const first = { nodes: [], connections: [], marker: 'первая версия' } as BotData;
  const latest = { ...first, marker: 'изменение при скрытой вкладке' } as BotData;
  const hook = renderHook(({ visible, data }) => useCodeWorkspaceActivity({
    ...hidden, elements: [{ type: 'code', visible }],
  }, data), { initialProps: { visible: false, data: first } });
  const emptySnapshot = hook.result.current.botData;
  hook.rerender({ visible: false, data: latest });
  expect(hook.result.current.botData).toBe(emptySnapshot);
  expect(hook.result.current.enabled).toBe(false);
  hook.rerender({ visible: true, data: latest });
  expect(hook.result.current.botData).toBe(latest);
  hook.rerender({ visible: false, data: first });
  expect(hook.result.current.botData).toBe(latest);
  hook.rerender({ visible: true, data: first });
  expect(hook.result.current.botData).toBe(first);
});

it('проверяет отображаемые области, а не только устаревшие флаги открытия', () => {
  expect(isCodeWorkspaceVisible({ ...hidden, codePanelVisible: true })).toBe(false);
  expect(isCodeWorkspaceVisible({ ...hidden, codeEditorVisible: true })).toBe(true);
  expect(isCodeWorkspaceVisible({ ...hidden, currentTab: 'export', elements: [{ type: 'codeEditor', visible: true }] })).toBe(true);
  expect(isCodeWorkspaceVisible({ ...hidden, currentTab: 'export' })).toBe(false);
});

it('не активирует код в скрытом мобильном сайдбаре', () => {
  const state = { ...hidden, codePanelVisible: true, elements: [{ type: 'sidebar', visible: true }] };
  expect(isCodeWorkspaceVisible(state)).toBe(true);
  expect(isCodeWorkspaceVisible({ ...state, hideSidePanels: true })).toBe(false);
});
