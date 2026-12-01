/** @fileoverview Пространственно скрытые тёплые карточки сохраняют touch-цель, а активные карточки остаются подробными. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mobilePinchRichFixture } from './mobile-pinch-rich-fixture';
import { cleanupMobileViewport, finger, finishMobileFrames, installMobileFrames, paintMobileFrame, touch } from './mobile-viewport-fixture';
import { OverviewSizeObserver } from './node-overview-fixture';

beforeEach(() => { installMobileFrames(); vi.stubGlobal('ResizeObserver', OverviewSizeObserver); });
afterEach(cleanupMobileViewport);
/** Два пальца сохраняют исходную DOM-цель при уходе камеры за экран.
 * @param target - Исходный дочерний элемент узла.
 * @param shift - Совместное горизонтальное перемещение пальцев.
 * @returns Контакты с постоянным расстоянием и исходными владельцами.
 */
const contacts = (target: HTMLElement, shift: number) => [
  { ...finger(1, 100 + shift, 400), target }, { ...finger(2, 300 + shift, 400), target },
];

it('rich-цель остаётся подключённой при панорамировании за экран и возврате в том же жесте', () => {
  const view = mobilePinchRichFixture(), card = view.card('overview-message');
  const target = card.querySelector<HTMLElement>('[data-canvas-rich-details] [data-block-label]')!;
  const image = card.querySelector('img');
  touch(target, 'touchstart', contacts(target, 0));
  touch(target, 'touchmove', contacts(target, -5000)); paintMobileFrame();
  expect(target.isConnected).toBe(true);
  expect(card.closest('[data-canvas-node-wrap]')).toHaveAttribute('data-canvas-culled');
  expect(card).not.toHaveAttribute('data-node-overview', 'true');
  expect(card.querySelector<HTMLElement>('[data-canvas-rich-details]')!.style.display).toBe('contents');
  const away = view.camera().panRef.current.x;
  touch(target, 'touchmove', contacts(target, 0)); paintMobileFrame();
  expect(view.camera().panRef.current.x - away).toBeCloseTo(5000);
  expect(target.isConnected).toBe(true);
  expect(card).not.toHaveAttribute('data-node-overview', 'true');
  expect(card.closest('[data-canvas-node-wrap]')).not.toHaveAttribute('data-canvas-culled');
  expect(card.querySelector('img')).toBe(image);
  touch(target, 'touchend', [], contacts(target, 0)); finishMobileFrames();
  expect(view.camera().viewportLiveRef.current).toBe(false);
  expect(JSON.stringify(view.nodes)).toBe(view.original); expect(view.edit).not.toHaveBeenCalled();
});

it('отменяет захваченный на видимом rich-элементе жест после куллинга и принимает следующий pan', () => {
  const view = mobilePinchRichFixture(), card = view.card('overview-message');
  const target = card.querySelector<HTMLElement>('[data-canvas-rich-details] [data-block-label]')!;
  touch(target, 'touchstart', contacts(target, 0));
  touch(target, 'touchmove', contacts(target, -5000)); paintMobileFrame();
  expect(card.closest('[data-canvas-node-wrap]')).toHaveAttribute('data-canvas-culled');
  expect(target.isConnected).toBe(true);
  touch(target, 'touchcancel', [], contacts(target, -5000));
  expect(view.camera().viewportLiveRef.current).toBe(false);
  const before = { ...view.camera().panRef.current };
  touch(view.root, 'touchstart', contacts(view.root, 0));
  touch(view.root, 'touchmove', contacts(view.root, 30));
  touch(view.root, 'touchend', [], contacts(view.root, 30)); finishMobileFrames();
  expect(view.camera().panRef.current).toEqual({ x: before.x + 30, y: before.y });
  expect(view.camera().zoomRef.current).toBe(33);
  expect(view.edit).not.toHaveBeenCalled();
});

it.each(['selected', 'source'] as const)('сохраняет полный режим %s узла за экраном и в глобальном обзоре', mode => {
  const options = mode === 'selected' ? { selectedNodeId: 'overview-message' } : { draftConnection: {
    fromNodeId: 'overview-message', portType: 'auto-transition' as const, startX: 120, startY: 220, currentX: 500, currentY: 500,
  } };
  const view = mobilePinchRichFixture(options), card = view.card('overview-message');
  touch(view.root, 'touchstart', contacts(view.root, 0));
  const far = contacts(view.root, -5000).map((point, index) => ({ ...point, clientX: -4800 + (index ? 20 : -20) }));
  touch(view.root, 'touchmove', far); paintMobileFrame();
  expect(view.camera().zoomRef.current).toBeCloseTo(6.6);
  expect(card).not.toHaveAttribute('data-node-overview', 'true');
  expect(card.querySelector<HTMLElement>('[data-canvas-rich-details]')!.style.display).toBe('contents');
  touch(view.root, 'touchcancel', [], far);
  expect(view.edit).not.toHaveBeenCalled(); expect(JSON.stringify(view.nodes)).toBe(view.original);
});
