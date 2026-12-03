/** @fileoverview Проверка управления HTTP-переходами при импорте, анализе и редактировании проекта через API. */
import { expect, it } from 'vitest';
import { botDataWithSheetsSchema } from '@shared/schema';
import { collectNodeTransitions } from './collect-nodes';
import { collectProjectNodeReferences } from './node-references';
import { removeNodeFromProject } from './project-mutate';
import { duplicateSheetInProject, removeSheetFromProject } from './sheet-ops';
import { moveSheetBetweenProjects } from './sheet-move-ops';
import { clearExternalNodeReferences } from './clear-external-references';

/** Формирует проект с локальным выходом успеха и межлистовой целью ошибки. */
function project() {
  const at = { x: 0, y: 0 };
  return botDataWithSheetsSchema.parse({ activeSheetId: 'main', sheets: [
    { id: 'main', name: 'Основной', nodes: [{ id: 'request', type: 'http_request', position: at, data: {
      httpRequestRoutingMode: 'success_error', httpRequestErrorTarget: 'err', autoTransitionTo: 'ok', enableAutoTransition: true,
    } }, { id: 'ok', type: 'message', position: at, data: {} }] },
    { id: 'other', name: 'Второй', nodes: [{ id: 'err', type: 'message', position: at, data: {} }] },
  ] });
}

it('проверяет обе ссылки при обходе проекта и выдаёт ошибочный переход только в раздельном режиме', () => {
  const graph = project();
  const request = graph.sheets[0].nodes[0];
  expect(collectProjectNodeReferences(graph).filter(ref => ref.sourceId === 'request').map(ref => ref.targetId)).toEqual(['ok', 'err']);
  expect(collectNodeTransitions(request)).toContainEqual({ label: 'httpRequestErrorTarget', target: 'err' });
  expect(collectNodeTransitions({ ...request, data: { ...request.data, httpRequestRoutingMode: 'after_request' } }))
    .not.toContainEqual({ label: 'httpRequestErrorTarget', target: 'err' });
});

it('повторный импорт и копирование сохраняют внешний выход и переназначают внутренний', () => {
  const copy = duplicateSheetInProject(JSON.stringify(project()), 'main');
  if ('error' in copy) throw new Error(copy.error);
  const sheet = copy.project.sheets.find(s => s.id === copy.project.activeSheetId)!;
  expect(sheet.nodes[0].data).toMatchObject({ httpRequestRoutingMode: 'success_error', autoTransitionTo: sheet.nodes[1].id, httpRequestErrorTarget: 'err' });
  const source = project().sheets[0].nodes[0];
  expect(clearExternalNodeReferences(source.data, new Set(['request', 'ok'])).httpRequestErrorTarget).toBeUndefined();
  expect(clearExternalNodeReferences(source.data, new Set(['request', 'err'])).httpRequestErrorTarget).toBe('err');
});

it('удаление локальной цели или листа отсоединяет соответствующий выход', () => {
  const graph = project();
  const local = removeNodeFromProject(graph, 'ok', 'main');
  if ('error' in local) throw new Error(local.error);
  expect(local.project.sheets[0].nodes[0].data.autoTransitionTo).toBeUndefined();
  expect(local.project.sheets[0].nodes[0].data.httpRequestErrorTarget).toBe('err');
  const remaining = removeSheetFromProject(graph, 'other');
  if ('error' in remaining) throw new Error(remaining.error);
  expect(remaining.project.sheets[0].nodes[0].data.httpRequestErrorTarget).toBeUndefined();
  expect(remaining.project.sheets[0].nodes[0].data.autoTransitionTo).toBe('ok');
});

it('перенос между проектами меняет ID внутреннего выхода при коллизии и отсоединяет внешний', () => {
  const source = project(), target = project();
  const request = source.sheets[0].nodes[0];
  request.data.httpRequestErrorTarget = 'ok';
  request.data.autoTransitionTo = 'err';
  const result = moveSheetBetweenProjects(source, target, 'main', 'move');
  if ('error' in result) throw new Error(result.error);
  const [http, failure] = result.target.sheets.find(sheet => sheet.id === result.newSheetId)!.nodes;
  expect(failure.id).not.toBe('ok');
  expect(http.data.httpRequestErrorTarget).toBe(failure.id);
  expect(http.data.autoTransitionTo).toBeUndefined();
  expect(result.source.sheets.map(sheet => sheet.id)).toEqual(['other']);
});
