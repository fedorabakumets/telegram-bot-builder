/** @fileoverview Слияние реальных маршрутов Express и реестра Swagger при запуске сервера. */
import express from 'express';
import { expect, it, vi } from 'vitest';
import { buildOpenApiDocument } from '../../server/swagger/setup-swagger';
import { buildOfflineDocument } from './build-offline-document';

/** Изолируем админские обработчики с подключением к БД, не участвующие в сборке спецификации. */
vi.mock('../../server/admin/setup-admin-routes', () => ({ setupAdminRoutes: vi.fn() }));

it('объединяет PUT и DELETE токена без конфликта operationId и сохраняет контракты обоих методов', () => {
  const app = express();
  app.put('/api/projects/:id/tokens/:tokenId', (_req, res) => res.end());
  app.delete('/api/projects/:projectId/tokens/:tokenId', (_req, res) => res.end());
  app.get('/api/runtime-probe/:id', (_req, res) => res.end());

  const { paths } = buildOpenApiDocument(app);
  const token = '/api/projects/{projectId}/tokens/{tokenId}';
  expect(paths['/api/runtime-probe/{id}'].get).toHaveProperty('operationId');
  expect(paths['/api/projects/{id}/tokens/{tokenId}']).toBeUndefined();
  expect(paths[token]).toEqual(buildOfflineDocument().paths[token]);
  expect(paths[token].put).toHaveProperty('operationId', 'put_api_projects_id_tokens_tokenId_53fe45ccefb18209');
  expect(paths[token].delete).toHaveProperty('operationId');
});
