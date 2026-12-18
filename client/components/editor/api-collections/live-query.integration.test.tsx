/** @fileoverview Проверка живой связи между формой query, редактором листа и HTTP-карточкой. */
import { fireEvent, render, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { botDataWithSheetsSchema } from '@shared/schema/tables/bot-sheets';
import { useNodeHandlers } from '@/pages/editor/hooks/use-node-handlers';
import { useBotEditor } from '../canvas/canvas/use-bot-editor';
import { HttpRequestPreview } from '../canvas/canvas-node/http-request-preview';
import { HttpRequestParameters } from '../properties/components/configuration/http-request-parameters';

/** Нода из проекта до появления подсказок названий и типов query-параметров. */
const first = nodeSchema.parse({ id: 'legacy', type: 'http_request', position: { x: 0, y: 0 }, data: {
  httpCollectionOperation: { collectionTitle: 'Telegram', method: 'POST', path: '/sendMessage' },
  httpRequestQueryParams: JSON.stringify([{ key: 'text', value: '' }]),
} });

/** Собирает те же форму, обработчик изменений и карточки, которые использует редактор. */
function LiveQueryFixture() {
  const [project, setProject] = useState(() => botDataWithSheetsSchema.parse({ activeSheetId: 'active',
    sheets: [{ id: 'active', name: 'Активный', nodes: [first, { ...first, id: 'other' }] }] }));
  const editor = useBotEditor({ nodes: project.sheets[0].nodes }, 'project/active');
  const { handleNodeUpdateWithSheets } = useNodeHandlers({ ...editor, botDataWithSheets: project,
    setBotDataWithSheets: setProject, onActionLog: () => {} });
  return <>
    <div data-testid="properties"><HttpRequestParameters data={editor.nodes[0].data} location="query"
      onUpdate={patch => handleNodeUpdateWithSheets(first.id, patch)} /></div>
    {editor.nodes.map(node => <div key={node.id} data-testid={node.id}><HttpRequestPreview node={node} /></div>)}
  </>;
}

it('показывает ввод, добавление и удаление строки только на редактируемой карточке до нажатия «Применить»', () => {
  const view = render(<LiveQueryFixture />);
  const form = within(view.getByTestId('properties'));
  const card = view.getByTestId('legacy');
  fireEvent.change(form.getByPlaceholderText('значение'), { target: { value: 'Привет' } });
  expect(card).toHaveTextContent('text: Привет');
  expect(view.getByTestId('other')).not.toHaveTextContent('Привет');
  fireEvent.click(form.getByRole('button', { name: 'Добавить параметр' }));
  fireEvent.change(form.getAllByPlaceholderText('param')[1], { target: { value: 'parse_mode' } });
  fireEvent.change(form.getAllByPlaceholderText('значение')[1], { target: { value: 'HTML' } });
  expect(card).toHaveTextContent('parse_mode: HTML');
  /** Выбираем удаление по имени параметра независимо от порядка кнопок разворачивания и очистки. */
  fireEvent.click(form.getByRole('button', { name: 'Удалить text' }));
  expect(card).not.toHaveTextContent('Привет');
  expect(card).toHaveTextContent('parse_mode: HTML');
});
