/** @fileoverview Создание связи использует живую камеру до React-коммита, а не старый снимок props. */
import { useRef } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { useConnectionDrag } from '../canvas/use-connection-drag';

/** Узлы, которые различают старую и уже отрисованную камеру. */
const nodes = [
  { id: 'source', type: 'delay', position: { x: 0, y: 0 }, data: {} },
  { id: 'stale-target', type: 'delay', position: { x: 200, y: 200 }, data: {} },
  { id: 'live-target', type: 'delay', position: { x: 400, y: 200 }, data: {} },
] as unknown as Node[];

afterEach(cleanup);

it.each([['pan', true], ['zoom', true], ['pan', false], ['zoom', false]] as const)('не соединяет со старой целью после живого %s до рендера, движение=%s', (camera, move) => {
  const panRef = { current: { x: 0, y: 0 } };
  const zoomRef = { current: 100 };
  const complete = vi.fn();
  /** Передаёт неизменные props и живые refs, как реальный viewport во время RAF-жеста. */
  function Canvas() {
    const canvasRef = useRef<HTMLDivElement>(null);
    const drag = useConnectionDrag({ nodes, canvasRef, pan: { x: 0, y: 0 }, zoom: 100, panRef, zoomRef,
      nodeSizes: new Map(nodes.map(node => [node.id, { width: 100, height: 100 }])), onConnectionComplete: complete });
    return <div data-testid="viewport"><div ref={canvasRef}>
      <button data-testid="port" onMouseDown={event => drag.handlePortMouseDown(event, 'source', 'auto-transition')}>Порт</button>
      <output data-testid="target">{drag.hoveredTargetNodeId}</output>
      <output data-testid="point">{drag.draftConnection?.currentX},{drag.draftConnection?.currentY}</output>
    </div></div>;
  }
  const view = render(<Canvas />);
  vi.spyOn(view.getByTestId('viewport'), 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 800, height: 600 } as DOMRect);
  fireEvent.mouseDown(view.getByTestId('port'), { button: 0, clientX: 100, clientY: 50 });
  if (camera === 'pan') panRef.current = { x: -200, y: 0 };
  else zoomRef.current = 50;
  const pointer = camera === 'pan' ? { clientX: 220, clientY: 220 } : { clientX: 220, clientY: 110 };
  if (move) {
    fireEvent.mouseMove(document, pointer);
    expect(view.getByTestId('target').textContent).toBe('live-target');
  }
  fireEvent.mouseUp(document, { ...pointer, button: 0 });
  expect(complete).toHaveBeenCalledExactlyOnceWith({ sourceNodeId: 'source', targetNodeId: 'live-target', portType: 'auto-transition', buttonId: undefined });
});
