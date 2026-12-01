/** @fileoverview Мобильная классификация сохраняется при повороте телефона и не зависит от высоты клавиатуры. */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getIsMobile, useIsMobile } from './use-mobile';

let coarse = true;
const listeners = new Map<string, Set<() => void>>();
/** Устанавливает размеры окна и физического экрана для отдельного сценария.
 * @param width - Ширина окна.
 * @param height - Высота окна.
 * @param screenWidth - Ширина физического экрана.
 * @param screenHeight - Высота физического экрана.
 */
function dimensions(width: number, height: number, screenWidth = width, screenHeight = height) {
  Object.defineProperties(window, { innerWidth: { configurable: true, value: width }, innerHeight: { configurable: true, value: height } });
  Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: width });
  Object.defineProperties(window.screen, { width: { configurable: true, value: screenWidth }, height: { configurable: true, value: screenHeight } });
}
beforeEach(() => {
  coarse = true; listeners.clear(); dimensions(390, 844);
  vi.stubGlobal('Telegram', undefined);
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
    matches: query === '(pointer: coarse)' ? coarse : window.innerWidth < 768,
    addEventListener: (_: string, callback: () => void) => {
      if (!listeners.has(query)) listeners.set(query, new Set());
      listeners.get(query)!.add(callback);
    },
    removeEventListener: (_: string, callback: () => void) => listeners.get(query)?.delete(callback),
  })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('сохраняет мобильный режим телефона после portrait → landscape', () => {
  const view = renderHook(useIsMobile);
  expect(view.result.current).toBe(true);
  act(() => { dimensions(844, 390); window.dispatchEvent(new Event('resize')); });
  expect(getIsMobile()).toBe(true);
  expect(view.result.current).toBe(true);
});
it('не превращает планшет или desktop в телефон при уменьшении высоты клавиатурой', () => {
  dimensions(1024, 800, 1024, 1366);
  expect(getIsMobile()).toBe(false);
  dimensions(1024, 300, 1024, 1366);
  expect(getIsMobile()).toBe(false);
  coarse = false; dimensions(844, 300, 844, 390);
  expect(getIsMobile()).toBe(false);
});
it('пересчитывает режим при изменении coarse pointer и удаляет слушатели', () => {
  dimensions(844, 390); coarse = false;
  const view = renderHook(useIsMobile);
  expect(view.result.current).toBe(false);
  act(() => { coarse = true; listeners.get('(pointer: coarse)')?.forEach(callback => callback()); });
  expect(view.result.current).toBe(true);
  view.unmount();
  expect([...listeners.values()].every(group => group.size === 0)).toBe(true);
});
it('сохраняет приоритет Telegram desktop и mobile платформ', () => {
  vi.stubGlobal('Telegram', { WebApp: { platform: 'tdesktop' } });
  expect(getIsMobile()).toBe(false);
  vi.stubGlobal('Telegram', { WebApp: { platform: 'ios' } });
  coarse = false; dimensions(1200, 900);
  expect(getIsMobile()).toBe(true);
});
