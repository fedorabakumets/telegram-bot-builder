/** @fileoverview Изолированный кэш элементов куллинга для каждого слоя холста без удержания закрытых листов. */

/** Элемент, видимость и геометрию которого хранит один слой холста. */
export interface TrackedCullElement {
  /** Узел либо портал текущего слоя. */
  el: HTMLElement;
  /** Применено ли скрытие вне viewport. */
  culled: boolean;
  /** Измеренная ширина портала. */
  w: number;
  /** Измеренная высота портала. */
  h: number;
}
/** Состояние одного содержимого холста. */
interface CanvasCullState {
  /** Карточки текущего слоя по идентификатору. */
  nodes: Map<string, TrackedCullElement>;
  /** Порталы текущего слоя. */
  portals: TrackedCullElement[];
  /** Отпечаток состава узлов. */
  signature: string;
  /** Число непосредственных потомков слоя. */
  childCount: number;
  /** Карточка под указателем, которую нельзя скрывать. */
  hovered: HTMLElement | null;
}
/** Слабые ключи не сохраняют закрытые холсты и не смешивают соседние редакторы. */
const states = new WeakMap<HTMLElement, CanvasCullState>();

/**
 * Убирает удержание карточки прежним указателем перед перемещением камеры.
 * @param content - Слой карточек холста, принимающий новый жест камеры.
 */
export function clearCanvasCullHover(content: HTMLElement): void {
  const state = states.get(content);
  if (state) state.hovered = null;
}

/**
 * Возвращает карту только запрошенного слоя, обновляя её после замены DOM с прежними ID.
 * @param content - Слой карточек одного холста.
 * @param signature - Отпечаток состава узлов.
 * @param culledAttribute - Атрибут, которым скрываются карточки вне viewport.
 * @returns Изолированные элементы и локальное состояние указателя.
 */
export function getCanvasCullState(content: HTMLElement, signature: string, culledAttribute: string): CanvasCullState {
  let state = states.get(content);
  if (!state) {
    state = { nodes: new Map(), portals: [], signature: '', childCount: -1, hovered: null };
    states.set(content, state);
    const local = state;
    content.addEventListener('pointerover', event => {
      if (content.hasAttribute('data-viewport-gesture')) { local.hovered = null; return; }
      local.hovered = (event.target as Element | null)?.closest('[data-canvas-node-wrap], [data-canvas-portal]') as HTMLElement | null;
    });
    content.addEventListener('pointerout', event => {
      const next = event.relatedTarget as Node | null;
      if (!next || !content.contains(next)) local.hovered = null;
    });
  }
  const staleNodes = Array.from(state.nodes).some(([id, entry]) => !content.contains(entry.el) || entry.el.dataset.canvasNodeWrap !== id);
  const stalePortals = state.portals.some(entry => !content.contains(entry.el));
  if (state.signature === signature && state.childCount === content.childElementCount && !staleNodes && !stalePortals) return state;
  state.signature = signature;
  state.childCount = content.childElementCount;
  state.nodes.clear();
  /** Создаёт запись из уже установленного состояния DOM без измерений раскладки. */
  const track = (el: HTMLElement): TrackedCullElement => ({ el, culled: el.hasAttribute(culledAttribute), w: 0, h: 0 });
  content.querySelectorAll<HTMLElement>('[data-canvas-node-wrap]').forEach(el => {
    const id = el.dataset.canvasNodeWrap;
    if (id) state!.nodes.set(id, track(el));
  });
  state.portals = Array.from(content.querySelectorAll<HTMLElement>('[data-canvas-portal]'), track);
  return state;
}
