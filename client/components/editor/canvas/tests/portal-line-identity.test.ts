/** @fileoverview Стабильная идентичность разных межлистовых линий без изменения их координат. */
import { expect, it } from 'vitest';
import type { Node } from '@/types/bot';
import { computeIncomingPortalLines, computePortalLines } from '../canvas-node/sheet-portal-positions';
import type { CrossSheetLink, SheetPortal } from '../canvas/utils/collect-cross-sheet-links';

/** Создаёт связь с заданными концами; кнопочная идентичность в текущей модели отсутствует. */
function link(sourceNodeId: string, targetNodeId: string): CrossSheetLink {
  return { sourceNodeId, targetNodeId, targetSheetId: 'other', targetSheetName: 'Другой', connectionType: 'button-goto' };
}
/** Создаёт один портал с несколькими связями. */
function portal(links: CrossSheetLink[]): SheetPortal[] {
  return [{ sheetId: 'other', sheetName: 'Другой', links }];
}
const nodes = ['a', 'b'].map((id, index) => ({ id, type: 'delay', position: { x: index * 300, y: index * 200 }, data: {} })) as unknown as Node[];
const positions = new Map([['other', { x: 900, y: 400 }]]);
const sizes = new Map(nodes.map(node => [node.id, { width: 100, height: 80 }]));

it('различает исходящие цели и повторные кнопочные связи, сохраняя геометрию и ключи при вставке', () => {
  const links = [link('a', 'remote-a'), link('a', 'remote-b'), link('a', 'remote-a')];
  const lines = computePortalLines(portal(links), positions, nodes, sizes);
  expect(new Set(lines.map(line => line.key)).size).toBe(3);
  expect(lines.map(({ key, ...geometry }) => geometry)).toEqual(Array(3).fill({ x1: 100, y1: 40, x2: 900, y2: 496 }));
  const inserted = computePortalLines(portal([link('b', 'remote-c'), ...links]), positions, nodes, sizes);
  expect(inserted.slice(1).map(line => line.key)).toEqual(lines.map(line => line.key));
});

it('различает входящие источники и повторы, сохраняя геометрию и ключи при вставке', () => {
  const links = [link('remote-a', 'a'), link('remote-b', 'a'), link('remote-a', 'a')];
  const lines = computeIncomingPortalLines(portal(links), positions, nodes, sizes);
  expect(new Set(lines.map(line => line.key)).size).toBe(3);
  expect(lines.map(({ key, ...geometry }) => geometry)).toEqual(Array(3).fill({ x1: 1476, y1: 496, x2: 0, y2: 40 }));
  const inserted = computeIncomingPortalLines(portal([link('remote-c', 'b'), ...links]), positions, nodes, sizes);
  expect(inserted.slice(1).map(line => line.key)).toEqual(lines.map(line => line.key));
});
