/** @fileoverview Создание и поиск стандартного условия, связанного с HTTP-статусом запроса. */
import { nanoid } from 'nanoid';
import type { Node } from '@shared/schema';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { normalizeHttpResponseStatuses } from '@shared/api-collections/operation-response-statuses';
import { canvasOverviewGeometry, DEFAULT_NODE_SIZE } from '../canvas/canvas/canvas-overview-geometry';
import type { CullNodeSize } from '../canvas/canvas/cull-canvas-nodes';
import { extractVariables } from '../properties/utils/variables-utils';
import { HTTP_NO_RESPONSE_DESCRIPTION } from './http-status-branch-guide';

/** Изменения графа, которые редактор применяет одной операцией. */
interface HttpStatusBranchPlan {
  /** Новое или уже подключённое стандартное условие. */
  condition: Node;
  /** Настройки исходного HTTP-запроса. */
  sourcePatch: Partial<Node['data']>;
  /** Нужно ли добавлять условие на текущий лист. */
  created: boolean;
}

/**
 * Находит выход для развилки кодов: выход ошибки в раздельном режиме и общий переход старых запросов.
 * @param source - Исходный запрос.
 * @param nodes - Узлы всех доступных листов.
 * @returns Целевой узел либо undefined при пустом идентификаторе или удалённой цели.
 */
function activeTarget(source: Node, nodes: readonly Node[]): Node | undefined {
  const { httpRequestRoutingMode, httpRequestErrorTarget, autoTransitionTo } = source.data;
  const id = (httpRequestRoutingMode === 'success_error' ? httpRequestErrorTarget : autoTransitionTo)?.trim();
  if (id) return nodes.find(node => node.id === id);
  return undefined;
}

/**
 * Проверяет, ведёт ли HTTP-запрос в условие по его текущей переменной статуса.
 * @param source - Настраиваемый узел.
 * @param nodes - Узлы проекта, включая возможную цель на другом листе.
 * @returns Связанное условие с сохранёнными ветками либо undefined, если связи нет.
 */
export function findHttpStatusCondition(source: Node, nodes: readonly Node[]): Node | undefined {
  const variable = source.data.httpRequestStatusVariable;
  if (source.type !== 'http_request' || source.data.httpRequestBatchEnabled || !variable?.trim()) return undefined;
  const target = activeTarget(source, nodes);
  if (target?.type === 'condition' && target.data.variable === variable) return target;
  return undefined;
}

/**
 * Подбирает свободное имя, включая переменные результатов, медиа и ссылки из существующих условий.
 * @param nodes - Узлы всего проекта с текущим черновиком запроса.
 * @returns Первое свободное имя статуса.
 */
function freeStatusVariable(nodes: Node[]) {
  const { textVariables, mediaVariables } = extractVariables(nodes);
  const names = [...textVariables, ...mediaVariables].map(variable => variable.name);
  for (const { data } of nodes) {
    for (const name of [data.variable, data.httpRequestResponseExtractTo, data.httpRequestBatchResultVariable, data.httpRequestPaginationOffsetVar]) {
      if (name) names.push(name);
    }
  }
  const used = new Set(names.map(name => name.trim().split(/[.\[]/, 1)[0]));
  let suffix = 1;
  while (used.has(suffix === 1 ? 'http_status' : 'http_status_' + suffix)) suffix++;
  return suffix === 1 ? 'http_status' : 'http_status_' + suffix;
}

/**
 * Ищет ближайший свободный промежуток справа на высоте исходной ноды с учётом реальных размеров.
 * @param source - Исходный HTTP-узел.
 * @param nodes - Соседние карточки активного листа.
 * @param branchCount - Количество выводимых строк нового условия.
 * @param measured - Измеренные размеры уже отрисованных карточек.
 * @returns Позиция новой ноды условия.
 */
function conditionPosition(source: Node, nodes: Node[], branchCount: number, measured: ReadonlyMap<string, CullNodeSize>) {
  const geometry = canvasOverviewGeometry([source, ...nodes], measured);
  const { width, height } = DEFAULT_NODE_SIZE, gap = 64;
  const y = source.position.y, bottom = y + height + Math.max(0, branchCount - 2) * 32;
  let x = source.position.x + geometry.get(source.id)!.width + gap;
  for (const node of [...nodes].sort((a, b) => a.position.x - b.position.x)) {
    const size = geometry.get(node.id)!;
    if (node.position.x >= x + width + gap) break;
    if (node.position.y < bottom + gap && node.position.y + size.height + gap > y) {
      x = Math.max(x, node.position.x + size.width + gap);
    }
  }
  return { x, y };
}

/**
 * Подготавливает изменения графа для ветвления по статусу HTTP без изменения входных объектов.
 * @param source - Актуальные настройки запроса на холсте.
 * @param sheetNodes - Узлы активного листа.
 * @param statuses - Объявленные в операции коды и классы HTTP-ответов.
 * @param allNodes - Узлы всех листов для межлистовых переходов и проверки имён переменных.
 * @param sizes - Измеренные размеры карточек текущего листа.
 * @returns Связанное условие и изменения запроса либо null для неподдерживаемой ноды.
 */
export function planHttpStatusBranch(source: Node, sheetNodes: Node[], statuses: readonly string[], allNodes?: Node[],
  sizes: ReadonlyMap<string, CullNodeSize> = new Map()): HttpStatusBranchPlan | null {
  if (source.type !== 'http_request' || source.data.httpRequestBatchEnabled) return null;
  const project = new Map((allNodes ?? sheetNodes).map(node => [node.id, node]));
  for (const node of sheetNodes) project.set(node.id, node);
  project.set(source.id, source);
  const nodes = [...project.values()];
  const existing = findHttpStatusCondition(source, nodes);
  if (existing) return { condition: existing, sourcePatch: {}, created: false };
  const variable = source.data.httpRequestStatusVariable?.trim() ? source.data.httpRequestStatusVariable : freeStatusVariable(nodes);
  const prior = activeTarget(source, nodes)?.id;
  /** Ошибка чтения тела сохраняет уже полученный код, включая успешные коды 2xx. */
  const codes = normalizeHttpResponseStatuses(statuses);
  /** Совпавшая ветка без цели останавливает выполнение, поэтому прежнюю цель получают все выходы. */
  const branches: Node['data']['branches'] = (codes.length ? codes : ['200']).map(code => ({
    id: 'status_' + code, label: code, operator: code.endsWith('XX') ? 'starts_with' : 'equals',
    value: code.endsWith('XX') ? code[0] : code, target: prior,
  }));
  /** Служебный статус позволяет обработать сбой до получения HTTP-ответа отдельно. */
  branches.push({ id: 'status_0', label: '0 — ' + HTTP_NO_RESPONSE_DESCRIPTION, operator: 'equals', value: '0', target: prior });
  branches.push({ id: 'else', label: 'Иначе', operator: 'else', value: '', target: prior });
  const condition = nodeSchema.parse({ id: nanoid(), type: 'condition', position: conditionPosition(source, sheetNodes, branches.length, sizes),
    data: { variable, branches } });
  const transition = source.data.httpRequestRoutingMode === 'success_error'
    ? { httpRequestErrorTarget: condition.id } : { enableAutoTransition: true, autoTransitionTo: condition.id };
  const sourcePatch: Partial<Node['data']> = { httpRequestStatusVariable: variable, ...transition };
  return { condition, sourcePatch, created: true };
}
