/** @fileoverview Настоящие кнопки масштаба прекращают удержание при потере владельца жеста. */
import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ZoomControls } from '../canvas/zoom-controls';
import { EditorCanvasSideControls } from '../canvas/editor-canvas-side-controls';
import { cleanupMobileViewport, installMobileFrames } from './mobile-viewport-fixture';

/** Нажатие основной кнопкой мыши. */
const primaryPress = { button: 0, isPrimary: true, pointerType: 'mouse' };

/** Создаёт реальные кнопки и счётчик пользовательских команд масштаба. */
function controls() {
  const zoomIn = vi.fn();
  const view = render(<ZoomControls zoom={100} canZoomIn canZoomOut canFitToContent
    onZoomIn={zoomIn} onZoomOut={() => {}} onResetZoom={() => {}} onFitToContent={() => {}}
    onZoomLevelChange={() => {}} />);
  return { ...view, zoomIn, button: view.getByTitle('Увеличить масштаб (Ctrl + +)') };
}
beforeEach(installMobileFrames);
afterEach(cleanupMobileViewport);

it('новое удержание заменяет предыдущую цепочку, не оставляя параллельных повторов', () => {
  const view = controls();
  fireEvent.pointerDown(view.button, primaryPress);
  act(() => vi.advanceTimersByTime(400));
  expect(view.zoomIn).toHaveBeenCalledTimes(2);
  fireEvent.pointerDown(view.button, primaryPress);
  expect(view.zoomIn).toHaveBeenCalledTimes(3);
  act(() => vi.advanceTimersByTime(400));
  expect(view.zoomIn).toHaveBeenCalledTimes(4);
});

it.each(['blur', 'hidden', 'unmount'])('завершает удержание при %s без позднего изменения камеры', reason => {
  const view = controls();
  fireEvent.pointerDown(view.button, primaryPress);
  expect(view.zoomIn).toHaveBeenCalledTimes(1);
  if (reason === 'blur') fireEvent(window, new Event('blur'));
  else if (reason === 'hidden') {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    fireEvent(document, new Event('visibilitychange'));
  } else view.unmount();
  act(() => vi.advanceTimersByTime(2500));
  expect(view.zoomIn).toHaveBeenCalledTimes(1);
});

/** Монтирует кнопки, которые редактор размещает около поиска или внизу холста. */
function editorControls() {
  const zoomIn = vi.fn();
  const zoomOut = vi.fn();
  /** @param canZoomIn - Доступно ли увеличение масштаба. */
  const buttons = (canZoomIn: boolean) => (
    <EditorCanvasSideControls zoom={100} canZoomIn={canZoomIn} canZoomOut canFit
      attachToSearch isFullscreen={false} onZoomIn={zoomIn} onZoomOut={zoomOut}
      onFit={() => {}} onToggleFullscreen={() => {}} />
  );
  const view = render(buttons(true));
  return { ...view, zoomIn, zoomOut, reachLimit: () => view.rerender(buttons(false)) };
}

it.each([
  ['Приблизить', 'zoomIn'],
  ['Отдалить', 'zoomOut'],
] as const)('повторяет «%s» при удержании и не добавляет шаг после отпускания', (label, action) => {
  const view = editorControls();
  const button = view.getByRole('button', { name: label });
  fireEvent.pointerDown(button, primaryPress);
  act(() => vi.advanceTimersByTime(680));
  expect(view[action]).toHaveBeenCalledTimes(3);

  fireEvent.pointerUp(button, primaryPress);
  fireEvent.click(button, { detail: 1 });
  act(() => vi.advanceTimersByTime(500));
  expect(view[action]).toHaveBeenCalledTimes(3);

  fireEvent.click(button, { detail: 0 });
  expect(view[action]).toHaveBeenCalledTimes(4);
});

it('не запускается от правой кнопки и прекращает повторы на пределе масштаба', () => {
  const view = editorControls();
  const button = view.getByRole('button', { name: 'Приблизить' });
  fireEvent.pointerDown(button, { ...primaryPress, button: 2 });
  expect(view.zoomIn).not.toHaveBeenCalled();

  fireEvent.pointerDown(button, primaryPress);
  view.reachLimit();
  act(() => vi.advanceTimersByTime(1000));
  expect(view.zoomIn).toHaveBeenCalledTimes(1);
});
