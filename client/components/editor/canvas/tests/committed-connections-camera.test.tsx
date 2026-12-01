/** @fileoverview Реальный программный SVG-коммит при неизменных memo-детях и безопасная анимация окна. */
import { memo, useRef } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { ConnectionsLayer } from '../canvas-node/connections-layer';
import { useCommittedConnectionsCamera } from '../canvas/use-committed-connections-camera';

beforeEach(() => vi.stubGlobal('ResizeObserver', class {
  /** Размер окна передаётся явно через общий кэш. */ observe() {}
  /** Завершает тестовое наблюдение. */ disconnect() {}
}));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

/** Параметры внешней камеры, не передаваемые мемоизированному графу. */
interface CameraProps {
  /** Смещение камеры по X. */ x: number;
  /** Включена ли программная CSS-анимация. */ animate: boolean;
}

/**
 * Монтирует настоящие SVG-порталы и production-hook независимо от рендеров графа.
 * @param count - Количество связей для проверки большого графа.
 * @returns DOM, рендер-счётчик графа и управление программной камерой.
 */
function fixture(count = 1) {
  const target = { id: 'target', type: 'delay', position: { x: 4000, y: 100 }, data: {} };
  const sources = Array.from({ length: count }, (_, index) => ({ id: `source-${index}`, type: 'delay',
    position: { x: -1000, y: 100 + index }, data: { enableAutoTransition: true, autoTransitionTo: 'target' } }));
  const nodes = [...sources, target] as unknown as Node[];
  const sizes = new Map(nodes.map(node => [node.id, { width: 200, height: 100 }]));
  let graphRenders = 0;
  /** Граф не получает камеру и пропускает внешние рендеры. */
  const Graph = memo(function Graph() {
    graphRenders++;
    return <ConnectionsLayer nodes={nodes} nodeSizes={sizes} />;
  });
  /** Внешний холст использует тот же production-hook, что и настоящий Canvas. */
  function Harness({ x, animate }: CameraProps) {
    const canvasRef = useRef<HTMLDivElement | null>(null);
    const viewportSizeRef = useRef({ width: 800, height: 600 });
    const viewportLiveRef = useRef(false);
    useCommittedConnectionsCamera({ canvasRef, pan: { x, y: 0 }, zoom: 100,
      viewportSizeRef, viewportLiveRef, animateTransform: animate });
    return <div ref={element => {
      canvasRef.current = element;
      if (element) Object.defineProperties(element, {
        clientWidth: { configurable: true, value: 800 }, clientHeight: { configurable: true, value: 600 },
      });
    }} data-canvas-drop-zone="" data-testid="root">
      <div data-canvas-content="" className={animate ? 'transition-transform' : ''}
        style={{ transform: `translate(${x}px, 0px) scale(1)` }}><Graph /></div>
    </div>;
  }
  const view = render(<Harness x={100} animate={false} />);
  const root = view.getByTestId('root');
  const content = root.querySelector<HTMLElement>('[data-canvas-content]')!;
  const world = root.querySelector<SVGGElement>('[data-canvas-edge-world]')!;
  /** Меняет только внешнюю камеру без новых узлов или callback-пропсов графа. */
  const camera = (x: number, animate: boolean) => view.rerender(<Harness x={x} animate={animate} />);
  return { root, world, content, camera, graphRenders: () => graphRenders };
}

it('синхронизирует программную камеру при тех же memo-детях и оставляет кривую первого окна до конца анимации', () => {
  const view = fixture();
  expect(view.world.style.transform).toBe('translate(100px, 0px) scale(1)');
  expect(view.content.style.transition).toBe('');
  view.camera(0, true);
  expect(view.graphRenders()).toBe(1);
  expect(view.world.style.transform).toBe(view.content.style.transform);
  expect(view.world.style.transition).toContain('200ms');
  expect(view.content.style.transition).not.toBe('none');
  const curve = view.world.querySelector('path[data-canvas-edge-role="line"]')!;
  expect(Number(curve.getAttribute('d')?.match(/M ([^,]+)/)?.[1])).toBeCloseTo(-164, 5);
  view.camera(0, false);
  expect(view.world.style.transition).toBe('none');
  expect(Number(curve.getAttribute('d')?.match(/M ([^,]+)/)?.[1])).toBeCloseTo(-64, 5);
  expect(view.graphRenders()).toBe(1);
});

it('слишком далёкий переход синхронен, а следующий близкий снова может анимироваться', () => {
  const view = fixture();
  view.camera(-100000, true);
  expect(view.content.style.transition).toBe('none');
  expect(view.world.style.transition).toBe('none');
  expect(view.world.style.transform).toBe(view.content.style.transform);
  view.camera(-100000, false);
  expect(view.content.style.transition).toBe('');
  view.camera(-100010, true);
  expect(view.world.style.transition).toContain('200ms');
  expect(view.content.style.transition).not.toBe('none');
  expect(view.graphRenders()).toBe(1);
});

it('граф из 80 связей остаётся мгновенным даже при близком программном переходе', () => {
  const view = fixture(80);
  view.camera(0, true);
  expect(view.content.style.transition).toBe('none');
  expect(view.world.style.transition).toBe('none');
  expect(view.world.style.transform).toBe(view.content.style.transform);
  expect(view.graphRenders()).toBe(1);
});
