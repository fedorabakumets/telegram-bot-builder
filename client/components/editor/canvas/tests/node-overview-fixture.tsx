/** @fileoverview Настоящая медиа-нода и управляемое измерение для независимой проверки обзорного режима. */
import { render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { vi } from 'vitest';
import type { Node } from '@/types/bot';
import { CanvasNode } from '../canvas-node/canvas-node';

/** Измерения доставляются тестом, а не несуществующей раскладкой jsdom. */
export class OverviewSizeObserver {
  /** Все наблюдатели текущего теста. */
  static instances: OverviewSizeObserver[] = [];
  /** Функция доставки размера. */
  callback: ResizeObserverCallback;
  /** Наблюдаемый внешний контейнер. */
  target?: Element;
  /** Запоминает обработчик браузерных измерений.
   * @param callback - Обработчик изменений размеров.
   */
  constructor(callback: ResizeObserverCallback) { this.callback = callback; OverviewSizeObserver.instances.push(this); }
  /** Запоминает измеряемый контейнер. @param target - Обёртка ноды. */
  observe(target: Element): void { this.target = target; }
  /** Прекращает наблюдение без настоящего браузера. */
  disconnect(): void {}
  /** Не выполняет действий для ненаблюдаемого элемента. */
  unobserve(): void {}
  /** Доставляет контролируемый border-box размер.
   * @param width - Ширина в координатах канваса.
   * @param height - Высота в координатах канваса.
   */
  measure(width: number, height: number): void {
    this.callback([{ target: this.target, borderBoxSize: [{ inlineSize: width, blockSize: height }] } as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
}

/** Создаёт неизменяемую ноду с изображениями, видео и длинным текстом.
 * @returns Рабочая нода без доступа к проекту или production API.
 */
export function overviewTestNode(): Node {
  const node = { id: 'overview-message', type: 'message', position: { x: 120, y: 220 },
    data: { buttons: [], messageText: 'Подробное содержимое сообщения '.repeat(60), imageUrl: '/uploads/28/photo.jpg',
      attachedMedia: ['/uploads/28/attachment.png', '/uploads/28/preview.mp4'], keyboardType: 'none' } } as unknown as Node;
  Object.freeze(node.position); Object.freeze(node.data.buttons); Object.freeze(node.data.attachedMedia);
  Object.freeze(node.data); Object.freeze(node);
  return node;
}

/** Переключаемые визуальные состояния при неизменных данных проекта. */
export type OverviewOptions = Pick<ComponentProps<typeof CanvasNode>, 'overview' | 'overviewSize' | 'isSelected' | 'isMultiSelected'
  | 'isConnectionTarget' | 'isConnectionSource' | 'forceHover'>;

/** Монтирует настоящую ноду с неизменяемыми входными данными и отдельными callback-ами.
 * @param options - Начальный уровень детализации и состояние выбора.
 * @returns Нода, обёртка, команды переключения и счётчики изменений проекта.
 */
export function overviewFixture(options: OverviewOptions = { overview: true }) {
  const node = overviewTestNode(); const original = JSON.stringify(node);
  const callbacks = { onMove: vi.fn(), onMoveStart: vi.fn(), onMoveEnd: vi.fn(), onMoveCancel: vi.fn(), onSizeChange: vi.fn(), onClick: vi.fn() };
  const stable = { node, allNodes: [node], projectId: 28, zoomRef: { current: 1 }, panRef: { current: { x: 0, y: 0 } }, ...callbacks };
  /** Строит ту же вложенность viewport/слой/обёртка, сохраняя идентичность DOM ноды.
   * @param settings - Изменившиеся визуальные свойства.
   * @returns Разметка рабочей области.
   */
  const content = (settings: OverviewOptions) => <div data-testid="viewport"><div><CanvasNode {...stable} {...settings} /></div></div>;
  const view = render(content(options));
  return { ...view, node, original, callbacks,
    update: (settings: OverviewOptions) => view.rerender(content(settings)),
    card: () => view.container.querySelector<HTMLElement>('[data-canvas-node]')!,
    wrapper: () => view.container.querySelector<HTMLElement>('[data-canvas-node-wrap]')!,
  };
}
