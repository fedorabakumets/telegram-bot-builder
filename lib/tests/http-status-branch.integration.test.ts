/** @fileoverview Проверяет переходы по HTTP-статусу на исполняемом Python-коде проекта. */
import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';
import { planHttpStatusBranch } from '../../client/components/editor/api-collections/http-status-branch';
import { nodeSchema, type Node } from '../../shared/schema/tables/node-schema';
import { generatePythonCode } from '../bot-generator';
import { safeNameFilter } from '../templates/filters/nunjucks-filters';

/**
 * Собирает HTTP-узел, вызов которого тестовый транспорт увидит по пути запроса.
 * @param name - Имя узла и его маршрута.
 * @param next - Имя следующего узла при активном переходе.
 * @returns Узел с настройками из штатной схемы.
 */
function request(name: string, next?: string): Node {
  return nodeSchema.parse({
    id: 'wire_' + name, type: 'http_request', position: { x: 0, y: 0 },
    data: {
      httpRequestMethod: 'GET', httpRequestUrl: 'https://routing.test/' + name,
      httpRequestResponseFormat: 'json', httpRequestResponseVariable: 'payload',
      enableAutoTransition: Boolean(next), autoTransitionTo: next && 'wire_' + next,
    },
  });
}

it('исполняет точные ветки раньше 4XX, направляет таймаут в ветку 0 и сохраняет старое продолжение', () => {
  const terminals = [
    request('original'), request('success', 'continued'), request('continued'),
    request('auth'), request('rate'), request('client'), request('no_response'),
  ];
  const graph = [...terminals];
  const handlers: string[] = [];
  for (const name of ['preserved', 'selected']) {
    const source = request(name, 'original');
    source.data.httpRequestStatusVariable = 'wire_status';
    const planned = planHttpStatusBranch(source, [source, ...graph], ['4XX', '429', '200', '401', '403', 'default']);
    if (!planned) throw new Error('Ветвление по статусам не создано');
    if (name === 'selected') {
      const targets: Record<string, string> = { '0': 'wire_no_response', '200': 'wire_success', '401': 'wire_auth', '403': '', '429': 'wire_rate' };
      for (const branch of planned.condition.data.branches) {
        if (branch.operator === 'equals') branch.target = targets[branch.value];
        if (branch.operator === 'starts_with') branch.target = 'wire_client';
      }
    }
    graph.push({ ...source, data: { ...source.data, ...planned.sourcePatch } }, planned.condition);
    handlers.push('handle_callback_' + safeNameFilter(planned.condition.id));
  }
  const code = generatePythonCode({ nodes: graph }, { botName: 'StatusRouting', userDatabaseEnabled: false });
  const result = execFileSync('python', ['-X', 'utf8', 'lib/tests/http-request-fields-runtime.py', 'status', ...handlers], {
    input: code, encoding: 'utf8', timeout: 15_000, stdio: ['pipe', 'pipe', 'pipe'],
  });
  expect(result).toBe('');
});
