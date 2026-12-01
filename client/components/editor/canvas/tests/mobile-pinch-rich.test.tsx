/** @fileoverview Повторный pinch 33→6→33 сохраняет якорь, богатый DOM и изоляцию портов после смены LOD. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mobilePinchRichFixture } from './mobile-pinch-rich-fixture';
import { cleanupMobileViewport, finger, finishMobileFrames, installMobileFrames, paintMobileFrame, touch } from './mobile-viewport-fixture';
import { OverviewSizeObserver } from './node-overview-fixture';

beforeEach(() => { installMobileFrames(); vi.stubGlobal('ResizeObserver', OverviewSizeObserver); });
afterEach(cleanupMobileViewport);
/** Формирует два принадлежащих холсту контакта с неподвижным центром.
 * @param root - Исходная цель пальцев.
 * @param span - Половина расстояния между пальцами.
 * @returns Контакты с постоянными идентификаторами.
 */
const pair = (root: HTMLElement, span: number) => [
  { ...finger(1, 195 - span, 400), target: root }, { ...finger(2, 195 + span, 400), target: root },
];

it('трижды проходит 33→6→33 с постоянным мировым якорем и сохранённым богатым DOM', () => {
  const view = mobilePinchRichFixture();
  const image = view.card('overview-message').querySelector('img');
  const target = view.card('overview-message').querySelector<HTMLElement>('[data-canvas-rich-details] [data-block-label]')!;
  expect(image).not.toBeNull();
  expect(target).not.toBeNull();
  const initial = view.camera().panRef.current;
  const world = { x: (195 - initial.x) / .33, y: (400 - initial.y) / .33 };
  for (let cycle = 0; cycle < 3; cycle++) {
    touch(target, 'touchstart', pair(target, 110));
    for (const zoom of [25, 16, 13, 6, 13, 17, 25, 33]) {
      expect(target.isConnected).toBe(true);
      touch(target, 'touchmove', pair(target, 110 * zoom / 33)); paintMobileFrame();
      expect(target.isConnected).toBe(true);
      const current = view.camera(), scale = current.zoomRef.current / 100;
      expect(current.zoomRef.current).toBeCloseTo(zoom);
      expect((195 - current.panRef.current.x) / scale).toBeCloseTo(world.x);
      expect((400 - current.panRef.current.y) / scale).toBeCloseTo(world.y);
      /** Видимые карточки сохраняют содержимое даже на 6%; обзор допустим только за экраном. */
      expect(view.card('overview-message')).not.toHaveAttribute('data-node-overview', 'true');
      const details = view.card('overview-message').querySelector<HTMLElement>('[data-canvas-rich-details]')!;
      expect(details.style.display).toBe('contents');
      expect(details).not.toHaveAttribute('aria-hidden', 'true');
      if (zoom === 6) {
        expect(view.card('keyboard')).not.toHaveAttribute('data-node-overview', 'true');
        expect(view.card('keyboard').querySelector('[data-button-id="next"]')).not.toBeNull();
      }
    }
    touch(target, 'touchend', [], pair(target, 110)); finishMobileFrames();
    expect(view.camera().viewportLiveRef.current).toBe(false);
    expect(view.card('overview-message').querySelector('img')).toBe(image);
  }
  expect(JSON.stringify(view.nodes)).toBe(view.original); expect(view.edit).not.toHaveBeenCalled();
});

it('доставляет move и end исходному rich-элементу при 6→33→6 без замены видимой карточки на glyph', () => {
  const view = mobilePinchRichFixture();
  touch(view.root, 'touchstart', pair(view.root, 110));
  touch(view.root, 'touchmove', pair(view.root, 20)); paintMobileFrame();
  touch(view.root, 'touchend', [], pair(view.root, 20)); finishMobileFrames();
  const target = view.card('overview-message').querySelector<HTMLElement>('[data-canvas-rich-details] [data-block-label]')!;
  expect(target).not.toBeNull();
  const initial = view.camera().panRef.current, base = view.camera().zoomRef.current;
  const world = { x: (195 - initial.x) / (base / 100), y: (400 - initial.y) / (base / 100) };
  touch(target, 'touchstart', pair(target, 20));
  for (const zoom of [13, 17, 25, 33, 17, 13, 6]) {
    expect(target.isConnected).toBe(true);
    expect(view.card('overview-message')).not.toHaveAttribute('data-node-overview', 'true');
    touch(target, 'touchmove', pair(target, 20 * zoom / base)); paintMobileFrame();
    expect(target.isConnected).toBe(true);
    expect(view.card('overview-message').querySelector<HTMLElement>('[data-canvas-rich-details]')!.style.display).toBe('contents');
    const current = view.camera(), scale = current.zoomRef.current / 100;
    expect(current.zoomRef.current).toBeCloseTo(zoom);
    expect((195 - current.panRef.current.x) / scale).toBeCloseTo(world.x);
    expect((400 - current.panRef.current.y) / scale).toBeCloseTo(world.y);
  }
  touch(target, 'touchend', [], pair(target, 20 * 6 / base)); finishMobileFrames();
  expect(view.camera().viewportLiveRef.current).toBe(false);
  expect(view.camera().zoom).toBeCloseTo(6);
  expect(JSON.stringify(view.nodes)).toBe(view.original); expect(view.edit).not.toHaveBeenCalled();
});

it('после zoom сохраняет 1↔2, отмену и следующий pan, не захватывая контакты управляющих кнопок и портов', () => {
  const view = mobilePinchRichFixture();
  touch(view.root, 'touchstart', pair(view.root, 110));
  touch(view.root, 'touchmove', pair(view.root, 20)); paintMobileFrame();
  const zoom = view.camera().zoomRef.current;
  const control = view.root.querySelector<HTMLElement>('[data-canvas-controls]')!;
  const port = view.root.querySelector<HTMLElement>('[data-port-type]')!;
  expect(port).not.toBeNull();
  for (const target of [control, port]) {
    const foreign = { ...finger(9, 250, 500), target };
    const event = touch(target, 'touchstart', [...pair(view.root, 20), foreign], [foreign]);
    /** Порт сам отменяет стандартное действие, управляющая кнопка сохраняет собственную обработку. */
    if (target === control) expect(event.defaultPrevented).toBe(false);
    expect(view.camera().zoomRef.current).toBe(zoom);
  }
  touch(view.root, 'touchend', [pair(view.root, 20)[0]], [pair(view.root, 20)[1]]);
  const first = { ...finger(1, 185, 420), target: view.root };
  touch(view.root, 'touchmove', [first]); paintMobileFrame();
  expect(view.camera().zoomRef.current).toBe(zoom);
  touch(view.root, 'touchcancel', [], [first]);
  expect(view.camera().viewportLiveRef.current).toBe(false);
  const before = { ...view.camera().panRef.current };
  /** Структурные контакты сохраняют нативную цель, не расширяя минимальный тип общего генератора касаний. */
  const start = [{ ...finger(1, 150, 400), target: view.root }];
  const end = [{ ...finger(1, 170, 430), target: view.root }];
  touch(view.root, 'touchstart', start);
  touch(view.root, 'touchmove', end);
  touch(view.root, 'touchend', [], end); finishMobileFrames();
  expect(view.camera().panRef.current).toEqual({ x: before.x + 20, y: before.y + 30 });
  expect(view.edit).not.toHaveBeenCalled(); expect(JSON.stringify(view.nodes)).toBe(view.original);
});
