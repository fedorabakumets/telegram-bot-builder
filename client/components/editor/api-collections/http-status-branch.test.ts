/** @fileoverview Проверка построения стандартного условия со статусами HTTP без потери связей проекта. */
import { describe, expect, it } from 'vitest';
import type { Node } from '@shared/schema';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { DEFAULT_NODE_SIZE } from '../canvas/canvas/canvas-overview-geometry';
import { findHttpStatusCondition, planHttpStatusBranch } from './http-status-branch';

/**
 * Собирает ноду в формате сохранённого проекта со штатными значениями по умолчанию.
 * @param id - Идентификатор на холсте.
 * @param type - Тип ноды.
 * @param data - Настройки для проверки.
 * @param x - Положение на листе.
 * @returns Узел после чтения штатной схемой.
 */
function node(id: string, type: Node['type'], data: Partial<Node['data']> = {}, x = 0) {
  return nodeSchema.parse({ id, type, data, position: { x, y: 40 } });
}

describe('условие по статусу HTTP', () => {
  /** Успешный выход может вести в другое условие по той же переменной, поэтому проверяем обе цели сразу. */
  it('в раздельном режиме вставляет условие только в выход ошибки, переносит его старую цель и переоткрывает само условие', () => {
    const success = node('success', 'condition', { variable: 'my_status' });
    const previousError = node('remote-error', 'message');
    const source = node('request', 'http_request', { httpRequestRoutingMode: 'success_error', httpRequestStatusVariable: 'my_status',
      enableAutoTransition: false, autoTransitionTo: success.id, httpRequestErrorTarget: previousError.id });
    expect(findHttpStatusCondition(source, [success, previousError])).toBeUndefined();
    const plan = planHttpStatusBranch(source, [source], ['200', '4XX'], [source, success, previousError])!;
    expect(plan.sourcePatch).toEqual({ httpRequestStatusVariable: 'my_status', httpRequestErrorTarget: plan.condition.id });
    expect(plan.condition.data.branches.map(({ value, target }) => [value, target])).toEqual([
      ['200', previousError.id], ['4', previousError.id], ['0', previousError.id], ['', previousError.id],
    ]);
    const updated = { ...source, data: { ...source.data, ...plan.sourcePatch } };
    const reopened = planHttpStatusBranch(updated, [updated], [], [success, previousError, plan.condition])!;
    expect(reopened).toEqual({ condition: plan.condition, created: false, sourcePatch: {} });
  });

  it('оставляет новые выходы без цели при свободном выходе ошибки и сохраняет цель успеха', () => {
    const success = node('success', 'message');
    const source = node('request', 'http_request', { httpRequestRoutingMode: 'success_error', autoTransitionTo: success.id });
    const plan = planHttpStatusBranch(source, [source, success], [])!;
    expect(plan.condition.data.branches.map(({ value, target }) => [value, target])).toEqual([['200', undefined], ['0', undefined], ['', undefined]]);
    expect({ ...source.data, ...plan.sourcePatch }).toMatchObject({ autoTransitionTo: success.id, httpRequestErrorTarget: plan.condition.id });
  });

  it('ставит точные коды раньше классов и добавляет ветку отсутствующего ответа перед «Иначе»', () => {
    const source = node('request', 'http_request');
    const plan = planHttpStatusBranch(source, [source], ['4XX', '404', '201', '2XX', '201', 'default', '0', '600'])!;
    expect(plan.condition.data.branches.map(b => [b.operator, b.value])).toEqual([
      ['equals', '201'], ['equals', '404'], ['starts_with', '2'], ['starts_with', '4'], ['equals', '0'], ['else', ''],
    ]);
    expect(plan.condition.data.branches.every(branch => !branch.target)).toBe(true);
    expect(plan.sourcePatch).toEqual({ httpRequestStatusVariable: 'http_status', enableAutoTransition: true, autoTransitionTo: plan.condition.id });
    expect(plan.condition.type).toBe('condition');
    expect(plan.condition.data.sourceNodeId).toBeUndefined();
    expect(source.data.autoTransitionTo).toBeUndefined();
  });

  it('сохраняет прежнюю межлистовую цель на всех новых ветках даже при legacy-флаге false', () => {
    const next = node('next', 'message');
    const source = node('request', 'http_request', { autoTransitionTo: next.id, httpRequestStatusVariable: 'custom_code' });
    expect(source.data.enableAutoTransition).toBe(false);
    const plan = planHttpStatusBranch(source, [source], ['0', 'default'], [source, next])!;
    expect(plan.condition.data.variable).toBe('custom_code');
    expect(plan.condition.data.branches.map(b => [b.label, b.target])).toEqual([
      ['200', next.id], ['0 — Нет ответа от API', next.id], ['Иначе', next.id],
    ]);
  });

  it('открывает подключённое условие на другом листе без изменения пользовательских выходов', () => {
    const condition = node('old', 'condition', { variable: 'code', branches: [
      { id: 'auth', operator: 'equals', value: '403', label: 'Доступ', target: 'help' },
      { id: 'default', operator: 'else', value: '', label: 'Дальше', target: 'another_sheet' },
    ] });
    const source = node('request', 'http_request', { autoTransitionTo: condition.id, httpRequestStatusVariable: 'code' });
    const plan = planHttpStatusBranch(source, [source], ['201'], [source, condition])!;
    expect(findHttpStatusCondition(source, [condition])).toBe(condition);
    expect(plan).toEqual({ condition, created: false, sourcePatch: {} });
  });

  it('при другом проверяемом значении сохраняет вручную настроенное условие как продолжение', () => {
    const previous = node('previous', 'condition', { variable: 'price', sourceNodeId: 'request' });
    const source = node('request', 'http_request', { httpRequestStatusVariable: 'code', autoTransitionTo: previous.id });
    const plan = planHttpStatusBranch(source, [source, previous], ['204'])!;
    expect(plan.created).toBe(true);
    expect(plan.condition.id).not.toBe(previous.id);
    expect(plan.condition.data.branches.map(b => b.target)).toEqual([previous.id, previous.id, previous.id]);
  });

  it('учитывает переменные на всех листах и не переносит висячий ID', () => {
    const source = node('request', 'http_request', { httpRequestResponseVariable: 'http_status', autoTransitionTo: 'deleted' });
    const remote = node('remote', 'http_request', { httpRequestStatusVariable: 'http_status_2', httpRequestResponseExtractTo: 'http_status_3' });
    const plan = planHttpStatusBranch(source, [source], [], [remote])!;
    expect(plan.condition.data.variable).toBe('http_status_4');
    expect(plan.condition.data.branches.every(b => b.target === undefined)).toBe(true);
  });

  it('размещает условие справа в свободной позиции активного листа', () => {
    const source = node('source', 'http_request', {}, 50);
    const neighbors = [node('one', 'message', {}, 420), node('two', 'http_request', {}, 770)];
    const position = planHttpStatusBranch(source, [source, ...neighbors], [])!.condition.position;
    const { width, height } = DEFAULT_NODE_SIZE;
    expect(position.x).toBeGreaterThan(source.position.x);
    for (const { position: other } of neighbors) {
      expect(position.x >= other.x + width || position.x + width <= other.x ||
        position.y >= other.y + height || position.y + height <= other.y).toBe(true);
    }
  });

  it('не создаёт условие для пакетного запроса и других типов нод', () => {
    expect(planHttpStatusBranch(node('batch', 'http_request', { httpRequestBatchEnabled: true }), [], [])).toBeNull();
    expect(planHttpStatusBranch(node('msg', 'message'), [], [])).toBeNull();
  });

  it('учитывает измеренную ширину источника и размеры препятствий в промежутке справа', () => {
    const source = node('wide', 'http_request', {}, 10);
    const blocker = { ...node('block', 'message'), position: { x: 880, y: -320 } };
    const distant = node('distant', 'message', {}, 5000);
    const geometry = new Map([[source.id, { width: 800, height: 190 }], [blocker.id, { width: 760, height: 520 }]]);
    const plan = planHttpStatusBranch(source, [source, distant, blocker], ['200'], undefined, geometry)!;
    expect(plan.condition.position.y).toBe(source.position.y);
    expect(plan.condition.position.x).toBeGreaterThanOrEqual(1640);
    expect(plan.condition.position.x + DEFAULT_NODE_SIZE.width).toBeLessThan(distant.position.x);
  });
});
