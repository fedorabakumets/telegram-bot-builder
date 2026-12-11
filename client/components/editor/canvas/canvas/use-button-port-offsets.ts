/** @fileoverview Ограниченный текущими узлами и рабочей областью кеш точных координат портов. */
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Node } from '@/types/bot';
import { buttonPortKey } from '../canvas-node/button-port-key';
import { hasHttpRoutingPorts } from '../canvas-node/http-routing-connections';

/** Layout-координаты правого края порта. */
type Offset = { /** Горизонтальная координата. */ x: number; /** Вертикальная координата. */ y: number };
/** Постоянные выходы специальных узлов существуют и до назначения перехода. */
const fixedPorts: Record<string, string[]> = {
  loop: ['loop-body', 'loop-after'],
  refund_stars: ['refund-success', 'refund-empty', 'refund-not-found', 'refund-already'],
  edit_star_subscription: ['sub-success', 'sub-empty', 'sub-error'],
  get_star_balance: ['bal-success', 'bal-error'],
  create_invoice_link: ['invoice-link-created', 'invoice-link-after-pay'],
};

/**
 * Изолирует геометрию по проекту/листу и удаляет исчезнувшие узлы, кнопки и ветви.
 * @param nodes - Текущие узлы, включая временно скрытые пространственным LOD.
 * @param scope - Идентификатор проекта и листа.
 * @returns Неизменяемый снимок и стабильный обработчик измерений.
 */
export function useButtonPortOffsets(nodes: Node[], scope: string) {
  const keys = useMemo(() => {
    const result = new Set<string>();
    for (const node of nodes) {
      const buttons = node.data.buttons ?? [];
      const branches = node.data.branches ?? [];
      /** Параллельная группа хранит выходы отдельно от condition-ветвей. */
      const parallel = node.data.parallelBranches ?? [];
      for (const entry of [...buttons, ...branches, ...parallel]) result.add(buttonPortKey(node.id, entry.id));
      for (const id of fixedPorts[node.type] ?? []) result.add(buttonPortKey(node.id, id));
      /** Оба HTTP-выхода можно измерить до назначения цели. */
      if (hasHttpRoutingPorts(node)) {
        result.add(buttonPortKey(node.id, 'http_success'));
        result.add(buttonPortKey(node.id, 'http_error'));
      }
    }
    return result;
  }, [nodes]);
  /** Возврат на тот же лист создаёт новое поколение и не оживляет старые ResizeObserver callbacks. */
  const token = useMemo(() => ({ scope }), [scope]);
  const latest = useRef({ token, keys });
  latest.current = { token, keys };
  const [state, setState] = useState({ scope, offsets: new Map<string, Offset>() });
  const offsets = useMemo(() => {
    if (state.scope !== scope) return new Map<string, Offset>();
    if ([...state.offsets.keys()].every(key => keys.has(key))) return state.offsets;
    return new Map([...state.offsets].filter(([key]) => keys.has(key)));
  }, [state, scope, keys]);
  useLayoutEffect(() => {
    setState(current => {
      if (current.scope !== scope) return { scope, offsets: new Map() };
      const retained = new Map([...current.offsets].filter(([key]) => keys.has(key)));
      return retained.size === current.offsets.size ? current : { scope, offsets: retained };
    });
  }, [scope, keys]);
  /** Позднее уведомление старого листа либо удалённой кнопки не восстанавливает устаревшие записи. */
  const mount = useCallback((nodeId: string, buttonId: string, offset: Offset) => {
    const key = buttonPortKey(nodeId, buttonId);
    if (latest.current.token !== token || !latest.current.keys.has(key)) return;
    setState(current => {
      if (latest.current.token !== token || !latest.current.keys.has(key)) return current;
      const previous = current.scope === scope ? current.offsets : new Map<string, Offset>();
      const old = previous.get(key);
      if (old?.x === offset.x && old.y === offset.y) return current;
      return { scope, offsets: new Map(previous).set(key, offset) };
    });
  }, [scope, token]);
  return { offsets, mount };
}
