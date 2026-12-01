/** @fileoverview Применение точных видимых сегментов SVG-связи с исходной фазой пунктира и единственной стрелкой. */
import type { ClippedCubicPath } from './clip-connection-cubic';

/** Неизменные исходные атрибуты и дополнительные DOM-сегменты одного React-пути. */
interface ClippedPathState {
  /** Клоны дополнительных видимых интервалов внутри родительской группы роли. */
  clones: SVGPathElement[];
  /** Исходное смещение пунктира до первого обрезания. */
  offset: string | null;
  /** Исходная стрелка для совместимых путей без явного идентификатора. */
  marker: string | null;
  /** Последний результат для обновления оформления после локального наведения. */
  result?: ClippedCubicPath;
}
/** Слабый кэш не удерживает удалённые связи, листы и их DOM-клоны. */
const states = new WeakMap<SVGPathElement, ClippedPathState>();
/** Геометрия и служебные поля клона обновляются отдельно от оформления React-пути. */
const RESERVED_ATTRIBUTES = new Set(['d', 'stroke-dashoffset', 'marker-end', 'id',
  'data-canvas-edge-geometry', 'data-canvas-edge-marker', 'data-canvas-edge-segment-clone']);

/**
 * Записывает только изменившийся атрибут, не создавая лишние SVG-инвалидации.
 * @param path - Обновляемый путь.
 * @param name - Название атрибута.
 * @param value - Новое значение либо отсутствие атрибута.
 */
function assign(path: SVGPathElement, name: string, value: string | null): void {
  if (path.getAttribute(name) === value) return;
  if (value === null) path.removeAttribute(name);
  else path.setAttribute(name, value);
}

/**
 * Повторяет оформление базового пути, сохраняя собственную геометрию каждого интервала.
 * @param base - Путь, управляемый React.
 * @param clone - Дополнительный видимый интервал.
 */
function copyAppearance(base: SVGPathElement, clone: SVGPathElement): void {
  for (const attribute of Array.from(clone.attributes)) {
    if (!RESERVED_ATTRIBUTES.has(attribute.name) && !base.hasAttribute(attribute.name)) clone.removeAttribute(attribute.name);
  }
  for (const attribute of Array.from(base.attributes)) {
    if (!RESERVED_ATTRIBUTES.has(attribute.name)) assign(clone, attribute.name, attribute.value);
  }
}

/**
 * Вычисляет период повторения пунктира, включая удвоение нечётного SVG-шаблона.
 * @param path - Путь с исходным шаблоном пунктира.
 * @returns Период в мировых координатах либо ноль для сплошной линии.
 */
function dashPeriod(path: SVGPathElement): number {
  const raw = path.getAttribute('stroke-dasharray');
  if (!raw || raw === 'none') return 0;
  const parts = raw.trim().split(/[\s,]+/).map(Number);
  if (parts.some(value => !Number.isFinite(value) || value < 0)) return 0;
  return parts.reduce((sum, value) => sum + value, 0) * (parts.length % 2 ? 2 : 1);
}

/**
 * Создаёт отдельный DOM-путь для каждого видимого интервала без повторной нарезки скрытых длинных дуг.
 * @param path - Базовый путь React внутри отдельной группы роли.
 * @param result - Обрезанная геометрия, полученная из неизменного исходного пути.
 */
export function applyClippedConnectionPath(path: SVGPathElement, result: ClippedCubicPath): void {
  let state = states.get(path);
  if (!state) {
    state = { clones: [], offset: path.getAttribute('stroke-dashoffset'), marker: path.getAttribute('marker-end') };
    states.set(path, state);
  }
  state.result = result;
  const segments = result.unchanged ? [{ d: result.d, t0: 0, t1: 1, prefixLength: 0 }] : result.segments;
  const extraCount = Math.max(0, segments.length - 1);
  while (state.clones.length > extraCount) state.clones.pop()!.remove();
  while (state.clones.length < extraCount && path.parentElement) {
    const clone = path.cloneNode(false) as SVGPathElement;
    clone.removeAttribute('id');
    clone.removeAttribute('data-canvas-edge-geometry');
    clone.removeAttribute('data-canvas-edge-marker');
    clone.setAttribute('data-canvas-edge-segment-clone', '');
    path.parentElement.appendChild(clone);
    state.clones.push(clone);
  }
  const period = dashPeriod(path);
  const id = path.getAttribute('data-canvas-edge-marker');
  const marker = id ? `url(#${id})` : state.marker;
  [path, ...state.clones].forEach((part, index) => {
    const segment = segments[index];
    if (part !== path) copyAppearance(path, part);
    assign(part, 'd', segment?.d ?? '');
    const offset = segment && period > 0 && !result.unchanged
      ? String(((Number(state.offset ?? 0) || 0) + segment.prefixLength) % period) : state.offset;
    assign(part, 'stroke-dashoffset', offset);
    assign(part, 'marker-end', segment && (result.unchanged || result.endVisible && segment.t1 >= 1 - 1e-8) ? marker : null);
  });
}

/**
 * Обновляет оформление уже обрезанных клонов после локального изменения hover или active.
 * @param root - Группа одной связи, управляемая React.
 */
export function refreshClippedConnectionPresentation(root: SVGGElement | null): void {
  root?.querySelectorAll<SVGPathElement>('[data-canvas-edge-geometry]').forEach(path => {
    const result = states.get(path)?.result;
    if (result) applyClippedConnectionPath(path, result);
  });
}
