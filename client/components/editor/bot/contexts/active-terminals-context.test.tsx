/** @fileoverview Проверка отсутствия повторного рендера при неизменном статусе терминала. */
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ActiveTerminalsProvider, useActiveTerminals } from './ActiveTerminalsContext';

it('сохраняет снимок при повторной регистрации и прежнем статусе', () => {
  let renders = 0;
  const { result } = renderHook(() => { renders++; return useActiveTerminals(); }, { wrapper: ActiveTerminalsProvider });
  const terminal = { projectId: 12, tokenId: 8, botName: 'Бот', isRunning: true };
  act(() => result.current.addTerminal(terminal));
  const snapshot = result.current;
  const previousRenders = renders;
  act(() => {
    result.current.addTerminal({ ...terminal });
    result.current.updateTerminalStatus(12, 8, true);
    result.current.updateTerminalStatus(99, 99, false);
  });
  expect(result.current).toBe(snapshot);
  expect(renders).toBe(previousRenders);
  act(() => result.current.updateTerminalStatus(12, 8, false));
  expect(result.current.terminals[0].isRunning).toBe(false);
});
