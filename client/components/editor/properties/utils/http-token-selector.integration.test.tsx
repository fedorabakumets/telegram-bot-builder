/** @fileoverview Выбор запомненного токена из общего списка переменных в следующей ноде условия. */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import type { Variable } from '../../inline-rich/types';
import { ConditionNodeConfiguration } from '../components/condition/ConditionNodeConfiguration';
import { extractVariables } from './variables-utils';

/** Условие получает выбранное имя, а строка меню описывает только назначение переменной. */
it('позволяет следующему условию выбрать имя переменной токена HTTP-ноды', async () => {
  const position = { x: 0, y: 0 };
  const condition = nodeSchema.parse({ id: 'check', type: 'condition', position, data: {} });
  const http = nodeSchema.parse({ id: 'api', type: 'http_request', position, data: {
    httpRequestUrl: '/bot001:DEMO/getMe', httpRequestPathTemplate: '/bot{token}/getMe',
    httpRequestPathValues: [{ name: 'token', value: '001:DEMO' }], httpRequestPathTokenVariable: 'saved_token',
    autoTransitionTo: condition.id,
  } });
  const nodes = [http, condition];
  const textVariables = extractVariables(nodes).textVariables as Variable[];
  const update = vi.fn();
  render(<ConditionNodeConfiguration selectedNode={condition} allNodes={nodes} getAllNodesFromAllSheets={[]}
    textVariables={textVariables} onNodeUpdate={update} />);
  fireEvent.keyDown(screen.getByRole('button', { name: 'Выбрать из списка' }), { key: 'Enter' });
  const menu = await screen.findByRole('menu');
  const token = within(menu).getByRole('menuitem', { name: /\{saved_token\}/ });
  expect(token).toHaveTextContent('Токен из пути HTTP-запроса');
  expect(token).not.toHaveTextContent(/001:DEMO|getMe/);
  fireEvent.click(token);
  expect(update).toHaveBeenCalledWith('check', { variable: 'saved_token' });
});
