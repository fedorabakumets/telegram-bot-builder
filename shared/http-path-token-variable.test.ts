/** @fileoverview Проверка имён переменных токена и их сохранения в данных HTTP-ноды. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { isHttpTokenVariableName } from './http-path-token-variable';
import { botDataWithSheetsSchema } from './schema/tables/bot-sheets';
import { nodeSchema } from './schema/tables/node-schema';
import { SYSTEM_VARIABLES } from './system-variables';

/** Нода из проекта, созданного до появления поля для сохранения токена. */
const node = { id: 'api', type: 'http_request', position: { x: 0, y: 0 },
  data: { httpRequestUrl: '/bot{token}/getMe' } };

it('принимает простые имена на кириллице, латинице и других письменностях', () => {
  for (const name of ['api_token', 'токен_2', '令牌۹', '_credential', 'Переменная', 'x'.repeat(200)]) {
    assert.equal(isHttpTokenVariableName(name), true, name);
  }
});

it('отклоняет пути, защищённые имена и лишние символы в helper и общей схеме', () => {
  const invalid = ['2key', '{api_token}', 'токен.поле', 'arr[0]', 'x-y', 'name ', 'name\n', 'x'.repeat(201),
    '__proto__', 'constructor', 'prototype', '__secret', '_variable_filters', 'bot_token', 'project_id', 'token_id',
    ...SYSTEM_VARIABLES.map(system => system.name)];
  for (const name of invalid) {
    assert.equal(isHttpTokenVariableName(name), false, name);
    assert.equal(nodeSchema.safeParse({ ...node, data: { ...node.data, httpRequestPathTokenVariable: name } }).success, false, name);
  }
  assert.equal(isHttpTokenVariableName(''), false);
});

it('сохраняет имя в JSON листа, различает выключение и старые ноды', () => {
  const data = { ...node.data, httpRequestPathTokenVariable: 'токен_2' };
  const project = { activeSheetId: 'main', sheets: [{ id: 'main', name: 'Лист', nodes: [{ ...node, data }] }] };
  const reopened = botDataWithSheetsSchema.parse(JSON.parse(JSON.stringify(botDataWithSheetsSchema.parse(project))));
  const saved = reopened.sheets[0].nodes[0].data;
  assert.equal(saved.httpRequestPathTokenVariable, 'токен_2');
  const cleared = JSON.parse(JSON.stringify({ httpRequestPathTokenVariable: '' }));
  assert.equal(nodeSchema.parse({ ...node, data: { ...saved, ...cleared } }).data.httpRequestPathTokenVariable, '');
  assert.equal(nodeSchema.parse(node).data.httpRequestPathTokenVariable, undefined);
});
