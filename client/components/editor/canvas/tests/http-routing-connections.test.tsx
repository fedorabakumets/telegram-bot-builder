/** @fileoverview Проверка независимых выходов HTTP, геометрии проводов и переходов между листами. */
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { canvasSheetSchema } from '@shared/schema/tables/bot-sheets';
import { collectConnections, ConnectionsLayer } from '../canvas-node/connections-layer';
import { buttonPortKey } from '../canvas-node/button-port-key';
import { connectHttpErrorPort, disconnectHttpErrorPort } from '../canvas-node/http-routing-connections';
import { collectCrossSheetLinks, collectIncomingCrossSheetLinks } from '../canvas/utils/collect-cross-sheet-links';
import { computePortalLines } from '../canvas-node/sheet-portal-positions';

afterEach(cleanup);
/** Флаг старого проекта может быть выключен при рабочем автопереходе. */
const source = nodeSchema.parse({ id: 'http', type: 'http_request', position: { x: 10, y: 20 },
  data: { httpRequestRoutingMode: 'success_error', autoTransitionTo: 'done' } });
const target = nodeSchema.parse({ id: 'done', type: 'message', position: { x: 600, y: 20 }, data: {} });
const sizes = new Map([['http', { width: 300, height: 150 }], ['done', { width: 240, height: 110 }]]);

it('позволяет подсоединить, заменить и удалить красный провод независимо от совпадающей зелёной цели', () => {
  const connected = connectHttpErrorPort(source, target.id);
  expect(collectConnections([connected, target])).toMatchObject([
    { type: 'auto-transition', httpPort: 'http_success', toId: 'done' },
    { type: 'button-goto', httpPort: 'http_error', buttonId: 'http_error', toId: 'done' },
  ]);
  expect(connectHttpErrorPort(connected, 'other').data).toMatchObject({ autoTransitionTo: 'done', httpRequestErrorTarget: 'other' });
  expect(disconnectHttpErrorPort(connected, 'other')).toBe(connected);
  expect(disconnectHttpErrorPort(connected, 'done')).toEqual(source);
  expect(collectConnections([{ ...connected, data: { ...connected.data, httpRequestErrorTarget: 'deleted' } }, target])).toHaveLength(1);
});

it.each([{ httpRequestRoutingMode: 'after_request' as const }, { httpRequestBatchEnabled: true }])(
  'сохраняет неактивную настройку и прежнюю единственную связь обычного или пакетного запроса', override => {
    const node = { ...source, data: { ...source.data, enableAutoTransition: true, httpRequestErrorTarget: 'done', ...override } };
    expect(connectHttpErrorPort(node, 'other')).toBe(node);
    expect(collectConnections([node, target])).toEqual([{ fromId: 'http', toId: 'done', type: 'auto-transition' }]);
  });

it('рисует линии от двух разных строк в холодном обзоре и уточняет координаты после измерения', () => {
  const nodes = [connectHttpErrorPort(source, 'done'), target];
  const ui = render(<ConnectionsLayer nodes={nodes} nodeSizes={sizes} overview />);
  /** Возвращает начало мирового пути по его стрелке. */
  const path = (marker: string) => ui.container.querySelector(`[data-canvas-edge-marker="${marker}"]`)
    ?.closest('[data-canvas-edge-path]')?.getAttribute('data-canvas-edge-path');
  expect(path('arrow-auto')).toMatch(/^M 316,128 /);
  expect(path('arrow-http-error')).toMatch(/^M 316,152 /);
  const offsets = new Map([[buttonPortKey('http', 'http_error'), { x: 301, y: 115 }]]);
  ui.rerender(<ConnectionsLayer nodes={nodes} nodeSizes={sizes} buttonPortYOffsets={offsets} />);
  expect(path('arrow-http-error')).toMatch(/^M 311,135 /);
  expect(ui.container.querySelector('#arrow-http-error polygon')?.getAttribute('fill')).toBe('#ef4444');
});

it('показывает оба исхода на исходном и целевом листах, привязывая исходящие порталы к тем же строкам', () => {
  const connected = connectHttpErrorPort(source, 'done');
  const sheets = [canvasSheetSchema.parse({ id: 'a', name: 'Запрос', nodes: [connected] }),
    canvasSheetSchema.parse({ id: 'b', name: 'Ответ', nodes: [target] })];
  const outgoing = collectCrossSheetLinks([connected], sheets, 'a');
  const incoming = collectIncomingCrossSheetLinks([target], sheets, 'b');
  for (const portal of [outgoing, incoming]) expect(portal[0].links.map(link => link.httpPort)).toEqual(['http_success', 'http_error']);
  const lines = computePortalLines(outgoing, new Map([['b', { x: 700, y: 50 }]]), [connected], sizes);
  expect(lines.map(line => [line.x1, line.y1])).toEqual([[316, 128], [316, 152]]);
});
