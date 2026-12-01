/** @fileoverview Настоящие кнопки масштаба прекращают удержание при потере владельца жеста. */
import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ZoomControls } from '../canvas/zoom-controls';
import { cleanupMobileViewport, installMobileFrames } from './mobile-viewport-fixture';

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
  fireEvent.pointerDown(view.button);
  act(() => vi.advanceTimersByTime(400));
  expect(view.zoomIn).toHaveBeenCalledTimes(2);
  fireEvent.pointerDown(view.button);
  expect(view.zoomIn).toHaveBeenCalledTimes(3);
  act(() => vi.advanceTimersByTime(400));
  expect(view.zoomIn).toHaveBeenCalledTimes(4);
});

it.each(['blur', 'hidden', 'unmount'])('завершает удержание при %s без позднего изменения камеры', reason => {
  const view = controls();
  fireEvent.pointerDown(view.button);
  expect(view.zoomIn).toHaveBeenCalledTimes(1);
  if (reason === 'blur') fireEvent(window, new Event('blur'));
  else if (reason === 'hidden') {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    fireEvent(document, new Event('visibilitychange'));
  } else view.unmount();
  act(() => vi.advanceTimersByTime(2500));
  expect(view.zoomIn).toHaveBeenCalledTimes(1);
});
