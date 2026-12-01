/** @fileoverview Геометрия touch-камеры с общей опорой для переноса центра и изменения масштаба. */

/** Положение камеры без зависимости от React. */
export interface TouchCameraView {
  /** Смещение камеры в экранных пикселях. */
  pan: { /** Горизонтальная координата. */ x: number; /** Вертикальная координата. */ y: number };
  /** Масштаб в процентах. */
  zoom: number;
}

/** Начальные параметры одного участка жеста с неизменным набором пальцев. */
export interface TouchCameraGesture {
  /** До двух пальцев, выбранных в начале участка жеста. */
  touches: Touch[];
  /** Камера в начале участка жеста. */
  view: TouchCameraView;
  /** Геометрия холста, измеренная один раз в начале всего жеста. */
  rect: Pick<DOMRect, 'left' | 'top'>;
}

/**
 * Запоминает участок жеста, не сохраняя изменяемый TouchList браузера.
 * @param touches - Текущие пальцы на экране.
 * @param view - Исходная камера.
 * @param rect - Сохранённое положение холста.
 * @returns Опора для следующего движения.
 */
export function beginTouchCameraGesture(touches: TouchList | Touch[], view: TouchCameraView,
  rect: TouchCameraGesture['rect']): TouchCameraGesture {
  return { touches: Array.from(touches).slice(0, 2), view: { pan: { ...view.pan }, zoom: view.zoom }, rect };
}

/**
 * Считает pan и pinch относительно первоначального центра, включая перенос обоих пальцев.
 * @param gesture - Опора текущего участка жеста.
 * @param touches - Текущие координаты пальцев.
 * @param minZoom - Минимальный масштаб в процентах.
 * @param maxZoom - Максимальный масштаб в процентах.
 * @returns Новая камера либо отсутствие результата после замены пальцев.
 */
export function moveTouchCameraGesture(gesture: TouchCameraGesture, touches: TouchList | Touch[],
  minZoom: number, maxZoom: number): TouchCameraView | undefined {
  const all = Array.from(touches);
  const current = gesture.touches.map(initial => all.find(touch => touch.identifier === initial.identifier));
  if (!current.length || current.some(touch => !touch)) return;
  const start = gesture.touches;
  const first = current[0]!;
  if (start.length === 1) return { zoom: gesture.view.zoom, pan: {
    x: gesture.view.pan.x + first.clientX - start[0].clientX,
    y: gesture.view.pan.y + first.clientY - start[0].clientY,
  } };
  const second = current[1]!;
  const initialDistance = Math.hypot(start[1].clientX - start[0].clientX, start[1].clientY - start[0].clientY);
  const distance = Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY);
  const zoom = Math.max(minZoom, Math.min(maxZoom, gesture.view.zoom * distance / Math.max(initialDistance, 1)));
  const ratio = zoom / gesture.view.zoom;
  const centerX = (first.clientX + second.clientX) / 2 - gesture.rect.left;
  const centerY = (first.clientY + second.clientY) / 2 - gesture.rect.top;
  const initialX = (start[0].clientX + start[1].clientX) / 2 - gesture.rect.left;
  const initialY = (start[0].clientY + start[1].clientY) / 2 - gesture.rect.top;
  return { zoom, pan: {
    x: centerX - (initialX - gesture.view.pan.x) * ratio,
    y: centerY - (initialY - gesture.view.pan.y) * ratio,
  } };
}
