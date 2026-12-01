/** @fileoverview Проверка отдельных интервалов пунктира, стрелок и взаимодействия с DOM-клонами связи. */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ConnectionEdge } from '../canvas-node/ConnectionEdge';
import { applyClippedConnectionPath } from '../canvas-node/apply-clipped-connection-path';
import type { ClippedCubicPath } from '../canvas-node/clip-connection-cubic';

/** Два видимых интервала одной исходной связи с разными фазами. */
const clipped: ClippedCubicPath = { d: 'не используется для объединения отдельных интервалов', unchanged: false, endVisible: true,
  segments: [{ d: 'M 5,0 C 6,0 7,0 8,0', t0: 0.1, t1: 0.3, prefixLength: 5 },
    { d: 'M 21,0 C 22,0 23,0 24,0', t0: 0.8, t1: 1, prefixLength: 21 }] };
/** Исходная геометрия восстанавливается без модификации проекта. */
const original = 'M 0,0 C 10,0 20,0 30,0';
const frames = new Map<number, FrameRequestCallback>();
let frameId = 0;
beforeEach(() => {
  frames.clear(); frameId = 0;
  vi.stubGlobal('requestAnimationFrame', vi.fn((callback: FrameRequestCallback) => { frames.set(++frameId, callback); return frameId; }));
  vi.stubGlobal('cancelAnimationFrame', vi.fn((id: number) => frames.delete(id)));
});
afterEach(() => { cleanup(); frames.clear(); vi.unstubAllGlobals(); });

/**
 * Монтирует настоящую связь и вручную предоставляет результат чистого геометрического отсечения.
 * @returns DOM роли, исходные команды и контролируемый рендер.
 */
function fixture() {
  const remove = vi.fn(); const hover = vi.fn();
  /** @param overview - Убирает декоративные роли. @returns SVG настоящей связи. */
  const tree = (overview = false) => <div data-canvas-content><svg><g data-canvas-edge-world>
    <ConnectionEdge connection={{ fromId: 'original-source', toId: 'original-target', type: 'auto-transition' }}
      d={original} appearance={{ color: '#22c55e', strokeWidth: 2, dashArray: '8 5', opacity: 0.8, markerId: 'arrow-auto' }}
      active={!overview} overview={overview} onConnectionHover={hover} onConnectionDelete={remove} />
  </g></svg></div>;
  const view = render(tree());
  Object.defineProperty(view.container.querySelector('[data-canvas-edge-world]')!, 'getScreenCTM', {
    value: () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }),
  });
  view.container.querySelectorAll<SVGPathElement>('[data-canvas-edge-geometry]').forEach(path => applyClippedConnectionPath(path, clipped));
  return { ...view, remove, hover, tree,
    role: (name: string) => view.container.querySelector<SVGGElement>(`[data-canvas-edge-role-group="${name}"]`)! };
}

it('разделяет интервалы всех ролей, сохраняет фазу и ставит стрелку только у настоящего конца', () => {
  const view = fixture();
  for (const role of ['shadow', 'glow', 'line', 'hit']) {
    const paths = view.role(role).querySelectorAll('path');
    expect(paths).toHaveLength(2);
    expect(paths[0].getAttribute('d')).toBe(clipped.segments[0].d);
    expect(paths[1].getAttribute('d')).toBe(clipped.segments[1].d);
    if (role !== 'hit') {
      expect(paths[0].getAttribute('stroke-dashoffset')).toBe('5');
      expect(paths[1].getAttribute('stroke-dashoffset')).toBe('8');
    }
    expect(paths[0].getAttribute('marker-end')).toBeNull();
    expect(paths[1].getAttribute('data-canvas-edge-geometry')).toBeNull();
    expect(paths[1].getAttribute('marker-end')).toBe(role === 'line' ? 'url(#arrow-auto-active)' : null);
  }
});
it('клонированная область наведения перемещает кнопку и удаляет исходную связь ровно один раз', () => {
  const view = fixture();
  const clonedHit = view.role('hit').querySelector('[data-canvas-edge-segment-clone]')!;
  fireEvent.mouseOver(clonedHit, { clientX: 80, clientY: 30, buttons: 0 });
  fireEvent.mouseMove(clonedHit, { clientX: 85, clientY: 35, buttons: 0 });
  act(() => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback(0)); });
  const button = view.container.querySelector('[data-connection-delete]')!;
  expect(button.getAttribute('transform')).toBe('translate(85, 35)');
  fireEvent.click(button);
  expect(view.remove).toHaveBeenCalledExactlyOnceWith('original-source', 'original-target', 'auto-transition');
});
it('снимает старые клоны при восстановлении оригинала и при размонтировании декоративной роли', () => {
  const view = fixture();
  const line = view.role('line').querySelector<SVGPathElement>('[data-canvas-edge-geometry]')!;
  applyClippedConnectionPath(line, { d: original, unchanged: true, endVisible: true, segments: [] });
  expect(view.role('line').querySelectorAll('path')).toHaveLength(1);
  expect(line.getAttribute('d')).toBe(original);
  expect(line.getAttribute('stroke-dashoffset')).toBeNull();
  expect(line.getAttribute('marker-end')).toBe('url(#arrow-auto-active)');
  view.rerender(view.tree(true));
  expect(view.container.querySelector('[data-canvas-edge-role-group="shadow"]')).toBeNull();
  expect(view.container.querySelector('[data-canvas-edge-role-group="glow"]')).toBeNull();
  expect(view.container.querySelectorAll('[data-canvas-edge-segment-clone]')).toHaveLength(1);
  view.unmount();
  expect(view.container.querySelectorAll('[data-canvas-edge-segment-clone]')).toHaveLength(0);
});
