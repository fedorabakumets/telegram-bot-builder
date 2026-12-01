/** @fileoverview Независимые регрессии обзорного DOM: без медиа, с прежней геометрией и полным режимом для взаимодействия. */
import { act, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { overviewFixture, OverviewSizeObserver } from './node-overview-fixture';

beforeEach(() => {
  OverviewSizeObserver.instances = [];
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('не монтирует медиа и порты в дешёвом обзорном DOM и ничего не меняет в проекте', () => {
  const view = overviewFixture();
  expect(view.card()).toHaveAttribute('data-node-overview', 'true');
  expect(view.container.querySelectorAll('img,video,audio,source,iframe,svg').length).toBe(0);
  expect(view.container.querySelector('[data-port-type]')).toBeNull();
  expect(view.card().textContent).toContain(view.node.id);
  expect(view.container.querySelectorAll('*').length).toBeLessThan(20);
  expect(JSON.stringify(view.node)).toBe(view.original);
  expect(view.callbacks.onMove).not.toHaveBeenCalled();
});

it('возвращает настоящее содержимое при приближении и снова убирает его при отдалении без замены DOM ноды', () => {
  const view = overviewFixture();
  const card = view.card();
  view.update({ overview: false });
  expect(view.container.querySelector('img[src="/uploads/28/photo.jpg"]')).not.toBeNull();
  expect(view.container.querySelector('video')).not.toBeNull();
  expect(view.card()).toBe(card);
  view.update({ overview: true });
  expect(view.container.querySelector('img,video,source,svg')).toBeNull();
  expect(view.card()).toBe(card);
  expect(JSON.stringify(view.node)).toBe(view.original);
  expect(view.callbacks.onMove).not.toHaveBeenCalled();
});

it.each(['isSelected', 'isMultiSelected', 'isConnectionTarget', 'isConnectionSource', 'forceHover'] as const)(
  'сохраняет полное содержимое для активного состояния %s независимо от обзорного масштаба', state => {
    const view = overviewFixture({ overview: true, [state]: true });
    expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
    expect(view.container.querySelector('img')).not.toBeNull();
    expect(JSON.stringify(view.node)).toBe(view.original);
    expect(view.callbacks.onMove).not.toHaveBeenCalled();
  },
);

it('сохраняет координаты и измеренный размер обёртки, не подменяя геометрию связей размером упрощённой карточки', () => {
  const view = overviewFixture({ overview: false });
  const observer = OverviewSizeObserver.instances[0];
  act(() => observer.measure(360, 480));
  expect(view.callbacks.onSizeChange).toHaveBeenLastCalledWith(view.node.id, { width: 360, height: 480 });
  view.callbacks.onSizeChange.mockClear();
  view.update({ overview: true, overviewSize: { width: 360, height: 480 } });
  expect(view.wrapper().style.left).toBe('120px');
  expect(view.wrapper().style.top).toBe('220px');
  expect(view.card().style.width).toBe('360px');
  expect(view.card().style.height).toBe('480px');
  act(() => observer.measure(100, 50));
  expect(view.callbacks.onSizeChange).not.toHaveBeenCalled();
  expect(JSON.stringify(view.node)).toBe(view.original);
});

it('показывает полный узел во время drag и не сохраняет отменённый жест', () => {
  const view = overviewFixture();
  const measure = vi.spyOn(view.getByTestId('viewport'), 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0 } as DOMRect);
  fireEvent.mouseDown(view.card(), { clientX: 2, clientY: 3 });
  expect(view.card()).not.toHaveAttribute('data-node-overview', 'true');
  expect(view.container.querySelector('img')).not.toBeNull();
  fireEvent.blur(window);
  expect(view.callbacks.onMoveEnd).not.toHaveBeenCalled();
  expect(view.callbacks.onMove).not.toHaveBeenCalled();
  expect(view.callbacks.onMoveCancel).toHaveBeenCalledOnce();
  expect(JSON.stringify(view.node)).toBe(view.original);
  measure.mockRestore();
});
