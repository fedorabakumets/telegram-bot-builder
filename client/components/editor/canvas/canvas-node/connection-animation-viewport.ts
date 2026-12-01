/** @fileoverview Ограниченный охват промежуточных камер без возвращения полного длинного пунктира. */
import type { ConnectionBounds } from './connection-viewport-geometry';

/** Известные размеры видимой области без чтений DOM-раскладки. */
interface AnimationViewportSize {
  /** Ширина окна в пикселях. */ width: number;
  /** Высота окна в пикселях. */ height: number;
}
/** Решение о безопасном CSS-переходе и геометрии, сохраняемой на время движения. */
interface ConnectionAnimationClip {
  /** Область подучастков связей в мировых координатах. */ viewport: ConnectionBounds;
  /** Допустим ли ограниченный анимированный переход. */ animate: boolean;
}

/**
 * Переводит видимое окно и запас в мировые координаты камеры.
 * @param pan - Смещение камеры в экранных пикселях.
 * @param zoom - Масштаб в процентах.
 * @param size - Размер видимого окна.
 * @returns Прямоугольник отсечения с запасом 64 экранных пикселя.
 */
export function connectionCameraViewport(pan: { x: number; y: number }, zoom: number,
  size: AnimationViewportSize): ConnectionBounds {
  const scale = zoom / 100;
  return { minX: (-pan.x - 64) / scale, minY: (-pan.y - 64) / scale,
    maxX: (size.width - pan.x + 64) / scale, maxY: (size.height - pan.y + 64) / scale };
}

/**
 * Сохраняет промежуточные кривые только при небольшом охвате старого и нового окна.
 * @param previousTransform - Предыдущая inline-трансформация мирового SVG-слоя.
 * @param pan - Новое смещение камеры.
 * @param zoom - Новый масштаб в процентах.
 * @param size - Размер видимого окна.
 * @param previousSweep - Ещё не завершённый безопасный переход при быстрой повторной фокусировке.
 * @returns Ограниченная область перехода либо мгновенный переход к целевому окну.
 */
export function connectionAnimationViewport(previousTransform: string, pan: { x: number; y: number },
  zoom: number, size: AnimationViewportSize, previousSweep?: ConnectionBounds): ConnectionAnimationClip {
  const target = connectionCameraViewport(pan, zoom, size);
  const translation = /translate\(\s*([-\d.e+]+)px\s*,\s*([-\d.e+]+)px\s*\)/i.exec(previousTransform);
  const scaling = /scale\(\s*([-\d.e+]+)\s*\)/i.exec(previousTransform);
  const x = Number(translation?.[1]); const y = Number(translation?.[2]); const scale = Number(scaling?.[1]);
  if (!translation || !scaling || ![x, y, scale].every(Number.isFinite) || scale <= 0) {
    return { viewport: target, animate: false };
  }
  const previous = connectionCameraViewport({ x, y }, scale * 100, size);
  const bounds = [previous, target, ...(previousSweep ? [previousSweep] : [])];
  const viewport = { minX: Math.min(...bounds.map(bound => bound.minX)), minY: Math.min(...bounds.map(bound => bound.minY)),
    maxX: Math.max(...bounds.map(bound => bound.maxX)), maxY: Math.max(...bounds.map(bound => bound.maxY)) };
  /** Каждая координата промежуточного окна — отношение аффинных функций с положительным масштабом. */
  const bounded = (viewport.maxX - viewport.minX) * zoom / 100 <= size.width * 3
    && (viewport.maxY - viewport.minY) * zoom / 100 <= size.height * 3;
  return bounded ? { viewport, animate: true } : { viewport: target, animate: false };
}
