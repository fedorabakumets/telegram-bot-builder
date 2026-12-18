/** @fileoverview Проверка назначения и удаления выходов цикла и поиска цели по ID. */
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { setLoopTarget } from '../canvas-node/loop-connections';
import { collectConnections } from '../canvas-node/connections-layer';
import { LoopConfiguration } from '../../properties/components/configuration/LoopConfiguration';

const position = { x: 0, y: 0 };
const loop = nodeSchema.parse({ type: 'loop', id: 'loop1', position, data: {} });
const node = nodeSchema.parse({ type: 'message', id: 'fruit_734', position, data: {} });

it('различает выходы с одной целью при замене и удалении', () => {
  const both = setLoopTarget(setLoopTarget(loop, 'loop-body', node.id), 'loop-after', node.id);
  expect(collectConnections([both, node]).map(edge => edge.buttonId)).toEqual(['loop-body', 'loop-after']);
  expect(setLoopTarget(both, 'loop-body', '').data).toMatchObject({ enableAutoTransition: false, afterLoopTo: node.id });
  expect(setLoopTarget(both, 'loop-after', '').data).toMatchObject({ autoTransitionTo: node.id, afterLoopTo: '' });
  expect(setLoopTarget(both, 'loop-body', 'next').data).toMatchObject({ autoTransitionTo: 'next', afterLoopTo: node.id });
});

it.each(['↻ Тело цикла', '→ После цикла'])('выбирает по ID с другого листа для выхода %s', async label => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  const scroll = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = vi.fn();
  try {
    const update = vi.fn();
    render(<LoopConfiguration selectedNode={loop} onNodeUpdate={update}
      getAllNodesFromAllSheets={[{ node: loop, sheetName: 'Первый' }, { node, sheetName: 'Другой' }]} />);
    fireEvent.click(screen.getByRole('button', { name: label }));
    const input = await screen.findByPlaceholderText('Поиск по ID, тексту или листу');
    fireEvent.change(input, { target: { value: node.id } });
    expect(update).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(update).toHaveBeenCalledWith(loop.id, label.startsWith('↻')
      ? { autoTransitionTo: node.id, enableAutoTransition: true } : { afterLoopTo: node.id });
  } finally {
    cleanup();
    Element.prototype.scrollIntoView = scroll;
    vi.unstubAllGlobals();
  }
});
