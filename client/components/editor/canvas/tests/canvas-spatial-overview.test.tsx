/** @fileoverview Пространственная детализация настоящего CanvasContent: до загрузки медиа, живое перемещение и неизменная геометрия. */
import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const previews = vi.hoisted(() => ({ image: vi.fn() }));
vi.mock('../canvas-node/image-attachment', async () => {
  const actual = await vi.importActual<typeof import('../canvas-node/image-attachment')>('../canvas-node/image-attachment');
  return { ...actual,
    /** Записывает факт монтирования настоящего медиа-превью, сохраняя исходную разметку.
     * @param props - Свойства настоящего компонента изображения.
     * @returns Неподменённое изображение ноды.
     */
    ImageAttachment(props: Parameters<typeof actual.ImageAttachment>[0]) {
      previews.image(props.node.id);
      return <actual.ImageAttachment {...props} />;
    },
  };
});
import { spatialFixture } from './canvas-spatial-fixture';
import { OverviewSizeObserver } from './node-overview-fixture';

beforeEach(() => {
  previews.image.mockClear(); OverviewSizeObserver.instances = [];
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('сразу оставляет далёкую ноду дешёвой, не монтируя её медиа до вычисления видимости', () => {
  const view = spatialFixture();
  expect(view.card('near')).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card('near').querySelector('img')).not.toBeNull();
  expect(view.card('far')).toHaveAttribute('data-node-overview', 'true');
  expect(view.card('far').querySelector('img,video,audio,source,svg')).toBeNull();
  expect(previews.image.mock.calls.some(([id]) => id === 'far')).toBe(false);
  expect(JSON.stringify(view.originals)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});

it('монтирует подробности при входе в экран и сохраняет их для дальнего возврата в пределах бюджета', () => {
  const view = spatialFixture();
  const far = view.card('far');
  expect(far.style.width).toBe('360px'); expect(far.style.height).toBe('480px');
  view.moveCamera(-9900);
  expect(view.spatialStore.getSnapshot()).toEqual(new Set(['near', 'far']));
  expect(view.card('far')).toBe(far);
  expect(far).not.toHaveAttribute('data-node-overview', 'true');
  expect(far.querySelector('img[src="/uploads/28/far.jpg"]')).not.toBeNull();
  expect(view.card('near')).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card('near').closest('[data-canvas-node-wrap]')).toHaveAttribute('data-canvas-culled');
  view.moveCamera(0);
  expect(view.spatialStore.getSnapshot()).toEqual(new Set(['near', 'far']));
  expect(view.card('far')).toBe(far);
  expect(far).not.toHaveAttribute('data-node-overview', 'true');
  expect(far.closest('[data-canvas-node-wrap]')).toHaveAttribute('data-canvas-culled');
  expect(far.querySelector('img')).not.toBeNull();
  expect(JSON.stringify([...view.sizes])).toBe(view.originalSizes);
  expect(JSON.stringify(view.originals)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});

it('не перерисовывает карточки на каждом кадре pan, пока набор видимых нод не изменился', () => {
  const view = spatialFixture();
  const reads = view.dataReads(); const images = previews.image.mock.calls.length;
  for (const x of [-10, -20, -40, -80]) view.moveCamera(x);
  expect(view.dataReads()).toBe(reads);
  expect(previews.image.mock.calls.length).toBe(images);
  view.moveCamera(-9900);
  expect(view.spatialStore.getSnapshot()).toEqual(new Set(['near', 'far']));
  expect(view.card('far')).not.toHaveAttribute('data-node-overview', 'true');
  const nextReads = view.dataReads(); const nextImages = previews.image.mock.calls.length;
  for (const x of [-9890, -9880, -9870]) view.moveCamera(x);
  /** Смена видимой области прогретого набора меняет только внешний куллинг без React-прохода по данным. */
  for (const x of [0, -9900, 0]) view.moveCamera(x);
  expect(view.dataReads()).toBe(nextReads);
  expect(previews.image.mock.calls.length).toBe(nextImages);
  expect(view.edit).not.toHaveBeenCalled();
});

it('определяет пересечение с запасом видимости по измеренной ширине карточки, а не только её начальной точке', () => {
  const view = spatialFixture();
  view.moveCamera(-10604);
  expect(view.spatialStore.getSnapshot()).toEqual(new Set(['near', 'far']));
  expect(view.card('far')).not.toHaveAttribute('data-node-overview', 'true');
  view.moveCamera(-10624);
  /** Бюджет сохраняет прогретую карточку и после дальнего ухода камеры. */
  expect(view.card('far')).not.toHaveAttribute('data-node-overview', 'true');
  view.moveCamera(-13000);
  expect(view.card('far')).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card('far').closest('[data-canvas-node-wrap]')).toHaveAttribute('data-canvas-culled');
  expect(view.card('far').querySelector('img')).not.toBeNull();
  expect(JSON.stringify([...view.sizes])).toBe(view.originalSizes);
  expect(view.edit).not.toHaveBeenCalled();
});

it('сохраняет полную выбранную ноду вне экрана и возвращает обзор после снятия выбора', () => {
  const view = spatialFixture();
  view.select('far');
  expect(view.card('far')).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card('far').querySelector('img')).not.toBeNull();
  view.select(null);
  expect(view.card('far')).toHaveAttribute('data-node-overview', 'true');
  expect(view.card('far').querySelector('img')).toBeNull();
  expect(JSON.stringify(view.originals)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});

it('оставляет перемещаемую ноду полной независимо от пространственного уровня и не записывает отменённый drag', () => {
  const view = spatialFixture();
  fireEvent.mouseDown(view.card('far'), { clientX: 20, clientY: 30 });
  expect(view.card('far')).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.card('far').querySelector('img')).not.toBeNull();
  fireEvent.blur(window);
  expect(view.card('far')).toHaveAttribute('data-node-overview', 'true');
  expect(JSON.stringify(view.originals)).toBe(view.original);
  expect(view.edit).not.toHaveBeenCalled();
});
