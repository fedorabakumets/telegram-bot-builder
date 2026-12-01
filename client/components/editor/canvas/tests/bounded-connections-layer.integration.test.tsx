/** @fileoverview Интеграция ограниченного SVG: мировые пути, отсечение, живая камера и точное удаление связи. */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { ConnectionsLayer } from '../canvas-node/connections-layer';
import { syncBoundedConnectionSvgs } from '../canvas-node/bounded-connections-viewport';
import { paintEditorViewport } from '../canvas/paint-editor-viewport';
import { readBezierSegments } from './bezier-test-geometry';

/** Неотрисованные кадры локальной кнопки удаления. */
const frames = new Map<number, FrameRequestCallback>();
beforeEach(() => {
  frames.clear(); let sequence = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++sequence, callback); return sequence; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal('ResizeObserver', class {
    /** Размеры теста уже известны до регистрации наблюдения. */ observe() {}
    /** Завершает наблюдение при удалении слоя. */ disconnect() {}
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

/**
 * Создаёт дальнюю связь и проходящую через экран связь с обоими концами вне viewport.
 * @returns Настоящий SVG-портал, слой карточек и управляемая команда камеры.
 */
function fixture() {
  const nodes = [
    { id: 'far-source', type: 'delay', position: { x: 10000, y: 10000 }, data: { enableAutoTransition: true, autoTransitionTo: 'far-target' } },
    { id: 'far-target', type: 'delay', position: { x: 10500, y: 10100 }, data: {} },
    { id: 'cross-source', type: 'delay', position: { x: -3000, y: 100 }, data: { enableAutoTransition: true, autoTransitionTo: 'cross-target' } },
    { id: 'cross-target', type: 'delay', position: { x: 4000, y: 100 }, data: {} },
  ] as unknown as Node[];
  const sizes = new Map(nodes.map(node => [node.id, { width: 200, height: 100 }]));
  const remove = vi.fn();
  const view = render(<div data-canvas-drop-zone="" data-testid="viewport" ref={element => {
    if (element) Object.defineProperties(element, { clientWidth: { configurable: true, value: 800 }, clientHeight: { configurable: true, value: 600 } });
  }}><div data-canvas-content="" style={{ transform: 'translate(0px, 0px) scale(1)' }}>
    <ConnectionsLayer nodes={nodes} nodeSizes={sizes} onConnectionDelete={remove} />
  </div></div>);
  const root = view.getByTestId('viewport'); const content = root.querySelector<HTMLElement>('[data-canvas-content]')!;
  const svg = root.querySelector<SVGSVGElement>('[data-canvas-bounded-svg]')!;
  const world = svg.querySelector<SVGGElement>('[data-canvas-edge-world]')!;
  const edges = Array.from(world.querySelectorAll<SVGGElement>('[data-canvas-edge-bounds]'));
  /** Применяет завершённую камеру без перезаписи данных или координат кривых. */
  const camera = (pan: { x: number; y: number }, zoom: number) => {
    content.style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})`;
    syncBoundedConnectionSvgs(root, pan, zoom, { width: 800, height: 600 });
  };
  camera({ x: 0, y: 0 }, 100);
  return { root, content, svg, world, edges, camera, remove };
}

/**
 * Читает исходную геометрию, которую обрезка сохраняет отдельно от реально рисуемых сегментов.
 * @param edge - Обёртка одной связи.
 * @returns Неизменяемый исходный путь.
 */
function originalPath(edge: Element): string { return edge.getAttribute('data-canvas-edge-path') ?? ''; }

it('помещает SVG в viewport вне слоя карточек, сохраняя исходные пути и ограничивая фильтр размерами экрана', () => {
  const view = fixture();
  const original = view.edges.map(originalPath); expect(original.every(Boolean)).toBe(true);
  expect(view.svg.parentElement).toBe(view.root); expect(view.content.contains(view.svg)).toBe(false);
  expect([view.svg.getAttribute('width'), view.svg.getAttribute('height'), view.svg.getAttribute('viewBox')]).toEqual(['800', '600', '0 0 800 600']);
  expect(view.svg.style.overflow).toBe('hidden');
  view.camera({ x: -100, y: 80 }, 25);
  expect(view.world.style.transform).toBe(view.content.style.transform);
  expect(view.edges.map(originalPath)).toEqual(original);
  const filter = view.svg.querySelector('[data-canvas-edge-filter]')!;
  expect(filter.getAttribute('filterUnits')).toBe('userSpaceOnUse');
  expect(['x', 'y', 'width', 'height'].map(attribute => Number(filter.getAttribute(attribute)))).toEqual([272, -448, 3456, 2656]);
});

it('сохраняет пересекающую экран связь с обоими концами снаружи и скрывает полностью удалённую', () => {
  const view = fixture();
  expect(view.edges).toHaveLength(2);
  expect(view.edges[0].style.display).toBe('none');
  expect(view.edges[1].style.display).not.toBe('none');
  const crossing = originalPath(view.edges[1]);
  expect(crossing).toMatch(/^M -2800,150 C /); expect(crossing).toMatch(/ 3991,150$/);
  const visible = view.edges[1].querySelector('[data-canvas-edge-role="line"]')!.getAttribute('d')!;
  expect(visible).not.toBe(crossing);
  for (const point of readBezierSegments(visible)[0].points) {
    expect(point.x).toBeGreaterThanOrEqual(-64.01); expect(point.x).toBeLessThanOrEqual(864.01);
    expect(point.y).toBeCloseTo(150, 2);
  }
  view.camera({ x: 0, y: 0 }, 1);
  expect(view.edges[0].style.display).not.toBe('none');
  expect(originalPath(view.edges[1])).toBe(crossing);
});

it('живой paint ограничивает реальные сегменты, сохраняя исходную мировую кривую и размер SVG', () => {
  const view = fixture(); const original = originalPath(view.edges[1]);
  act(() => paintEditorViewport(view.root, { x: 140, y: -70 }, 58, true, { width: 800, height: 600 }));
  expect(view.world.style.transform).toBe('translate(140px, -70px) scale(0.58)');
  expect(view.content.style.transform).toBe(`${view.world.style.transform} translateZ(0)`);
  expect(view.world.style.transition).toBe('none');
  expect([view.svg.style.width, view.svg.style.height]).toEqual(['800px', '600px']);
  expect(originalPath(view.edges[1])).toBe(original);
  const paths = Array.from(view.edges[1].querySelectorAll('[data-canvas-edge-role-group="line"] path'));
  expect(paths.length).toBeGreaterThan(0);
  const rendered = paths.flatMap(path => readBezierSegments(path.getAttribute('d') ?? '').flatMap(segment => segment.points));
  expect(rendered.length).toBeGreaterThan(0);
  for (const point of rendered) {
    expect(point.y).toBeCloseTo(150, 2);
    expect(point.x * 0.58 + 140).toBeGreaterThanOrEqual(-64.01);
    expect(point.x * 0.58 + 140).toBeLessThanOrEqual(864.01);
  }
  expect(view.edges[1].querySelector('path[marker-end]')).toBeNull();
});

it('удаление видимой связи после отсечения другой сохраняет исходные ID и мировую точку кнопки', () => {
  const view = fixture(); view.camera({ x: 100, y: 50 }, 50);
  Object.defineProperty(view.world, 'getScreenCTM', { value: () => ({ inverse: () => ({ a: 2, b: 0, c: 0, d: 2, e: -200, f: -100 }) }) });
  const edge = view.edges[1]; const hit = edge.querySelector('path[stroke="transparent"]')!;
  fireEvent.mouseOver(hit, { clientX: 150, clientY: 125, buttons: 0 });
  fireEvent.mouseMove(hit, { clientX: 150, clientY: 125, buttons: 0 });
  act(() => { const pending = Array.from(frames.values()); frames.clear(); pending.forEach(callback => callback(0)); });
  const button = edge.querySelector<SVGGElement>('[data-connection-delete]')!;
  expect(button.style.visibility).toBe('visible'); expect(button.getAttribute('transform')).toBe('translate(100, 150)');
  fireEvent.click(button);
  expect(view.remove).toHaveBeenCalledExactlyOnceWith('cross-source', 'cross-target', 'auto-transition');
});
