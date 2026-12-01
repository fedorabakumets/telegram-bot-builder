/** @fileoverview Настоящие медиа-карточки и порты для проверки ограниченного удержания после вертикального pan. */
import { act, render } from '@testing-library/react';
import { vi } from 'vitest';
import type { Node } from '@/types/bot';
import { CanvasContent } from '../canvas/canvas-content';
import { createCanvasSpatialStore } from '../canvas/canvas-spatial-store';
import { cullCanvasNodes } from '../canvas/cull-canvas-nodes';

/**
 * Создаёт неизменяемые сообщения с настоящими изображениями и переходами клавиатуры.
 * @param count - Количество карточек.
 * @param overlap - Разместить карточки в одной области для проверки превышения лимита видимыми узлами.
 * @param paired - Чередовать сообщения и клавиатуры, как в насыщенном реальном листе.
 * @param zoom - Масштаб начальной и живой камеры.
 * @returns Рабочая область, вертикальная камера и наблюдаемые данные проекта.
 */
export function retentionMediaFixture(count = 2, overlap = false, paired = false, zoom = 100) {
  const nodes: Node[] = Array.from({ length: count }, (_, index) => {
    const buttons = [{ id: `port-${index}`, text: 'Далее', action: 'goto', target: `retained-${(index + 1) % count}` }];
    Object.freeze(buttons[0]); Object.freeze(buttons);
    const keyboard = paired && index % 2 === 1;
    const position = Object.freeze({ x: keyboard ? 520 : 120, y: overlap ? 120 : 120 + (paired ? Math.floor(index / 2) * 400 : index * 1200) });
    const data = Object.freeze({ imageUrl: keyboard ? undefined : `/uploads/28/retained-${index}.jpg`, messageText: `Сообщение ${index}`,
      buttons, keyboardType: 'inline' });
    return Object.freeze({ id: `retained-${index}`, type: keyboard ? 'keyboard' : 'message', position, data }) as unknown as Node;
  });
  Object.freeze(nodes);
  const original = JSON.stringify(nodes);
  const sizes = new Map(nodes.map(node => [node.id, { width: 360, height: 320 }]));
  const originalSizes = JSON.stringify([...sizes]);
  const spatialStore = createCanvasSpatialStore({ width: 800, height: 600 });
  const edit = vi.fn();
  const pan = { x: 0, y: 0 };
  /** Передаёт новый снимок настоящих размеров, как после декодирования очередного изображения. */
  const content = (currentSizes = sizes) => <div data-testid="retention-viewport"><CanvasContent nodes={nodes}
    pan={pan} panRef={{ current: pan }} zoom={zoom} zoomRef={{ current: zoom }} selectedNodeId={null}
    onNodeSelect={vi.fn()} onNodeDelete={edit} onNodeMove={edit} onNodesUpdate={edit}
    onSizeChange={vi.fn()} nodeSizes={currentSizes} spatialStore={spatialStore} projectId={28} showPortals={false} /></div>;
  const view = render(content());
  return { ...view, nodes, original, sizes, originalSizes, edit, spatialStore,
    /** Получает ту же внешнюю карточку, даже когда её подробности свёрнуты. */
    card: (index: number) => view.container.querySelector<HTMLElement>(`[data-canvas-node-wrap="retained-${index}"] [data-canvas-node]`)!,
    /** Публикует только визуальную камеру без изменения координат проекта. */
    camera: (y: number) => act(() => {
      /** Внешний куллинг скрывает прогретые тела, не меняя разметку и порты. */
      cullCanvasNodes(view.container, { x: 0, y }, zoom, sizes, new Set(), `retention-${count}`, { width: 800, height: 600 });
      spatialStore.publishFrame({ x: 0, y }, zoom, 800, 600);
    }),
    /** Имитирует новый неизменяемый снимок ResizeObserver без изменения данных узлов. */
    updateSizes: (nextSizes: typeof sizes) => view.rerender(content(nextSizes)),
  };
}
