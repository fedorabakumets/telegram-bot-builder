/** @fileoverview Завершение соединения проверяет видимую область, а не скрытые узлы за её границами. */
import { useRef } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { useConnectionDrag } from '../canvas/use-connection-drag';

afterEach(cleanup);

it.each([
  ['справа', 801, 200], ['слева', -1, 200], ['сверху', 200, -1], ['снизу', 200, 601],
  ['внутри', 799, 599],
] as const)('завершение %s проверяет экранную точку относительно actual viewport', (side, x, y) => {
  const complete = vi.fn();
  /** Холст смещён на странице; цель лежит ровно под конечной мировой точкой жеста. */
  function Canvas() {
    const canvasRef = useRef<HTMLDivElement>(null);
    const nodes = [
      { id: 'source', type: 'delay', position: { x: 0, y: 0 }, data: {} },
      { id: 'target', type: 'delay', position: { x: x - 10, y: y - 10 }, data: {} },
    ] as unknown as Node[];
    const drag = useConnectionDrag({ nodes, canvasRef, pan: { x: 0, y: 0 }, zoom: 100,
      nodeSizes: new Map(nodes.map(node => [node.id, { width: 20, height: 20 }])), onConnectionComplete: complete });
    return <div data-testid="viewport"><div ref={canvasRef}>
      <button onMouseDown={event => drag.handlePortMouseDown(event, 'source', 'auto-transition')}>Порт</button>
      <output>{drag.draftConnection ? 'active' : 'idle'}</output>
    </div></div>;
  }
  const view = render(<Canvas />);
  vi.spyOn(view.getByTestId('viewport'), 'getBoundingClientRect').mockReturnValue({ left: 100, top: 50, width: 800, height: 600 } as DOMRect);
  fireEvent.mouseDown(view.getByRole('button'), { button: 0, clientX: 120, clientY: 60 });
  fireEvent.mouseUp(document, { button: 0, clientX: 100 + x, clientY: 50 + y });
  expect(complete).toHaveBeenCalledTimes(side === 'внутри' ? 1 : 0);
  expect(view.container.querySelector('output')?.textContent).toBe('idle');
});
