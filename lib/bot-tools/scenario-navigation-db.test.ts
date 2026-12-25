/**
 * @fileoverview Тесты подтверждения массовой правки навигации через API
 * @module lib/bot-tools/scenario-navigation-db.test
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rewriteButtonNavigationInDb } from './scenario-navigation-db.ts';

const fetchMock = vi.fn();

vi.mock('./api-fetch.ts', () => ({
  apiFetch: (...args: unknown[]) => fetchMock(...args),
}));

/**
 * Создаёт минимальный проект с кнопочным переходом.
 * @returns HTTP-ответ с тестовым project.json
 */
function projectResponse(): Response {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      id: 14, revision: 5,
      data: {
        version: 2,
        activeSheetId: 'main',
        sheets: [{
          id: 'main',
          name: 'Главная',
          nodes: [
            {
              id: 'kb',
              type: 'keyboard',
              position: { x: 0, y: 0 },
              data: {
                keyboardType: 'inline',
                buttons: [{ id: 'b', text: 'Экран', action: 'goto', target: 'screen' }],
              },
            },
            {
              id: 'screen',
              type: 'message',
              position: { x: 200, y: 0 },
              data: { messageText: 'Экран' },
            },
          ],
        }],
      },
    }),
  } as Response;
}

describe('rewriteButtonNavigationInDb', () => {
  beforeEach(() => fetchMock.mockReset());

  it('без confirm читает план, но не отправляет PUT', async () => {
    fetchMock.mockResolvedValue(projectResponse());
    const result = await rewriteButtonNavigationInDb(14, 'edit_current', false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]?.method).toBeUndefined();
    expect(result).toMatchObject({ applied: false, requiresConfirmation: true, changed: 1 });
  });

  it('с confirm записывает проект одним PUT', async () => {
    fetchMock.mockResolvedValueOnce(projectResponse()).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ id: 14, revision: 6, persistence: { confirmed: true, projectId: 14, revision: 6 } }),
    });
    const result = await rewriteButtonNavigationInDb(14, 'edit_current', true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1]?.method).toBe('PUT');
    /** Пишем относительно прочитанной ревизии и проверяем подтверждение. */
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).expectedRevision).toBe(5);
    expect(result).toMatchObject({ applied: true, changed: 1, revision: 6 });
  });

  it('не пишет проект, если старый сервер не передал базовую ревизию', async () => {
    const { data } = await projectResponse().json();
    fetchMock.mockResolvedValueOnce(Response.json({ data }));
    const result = await rewriteButtonNavigationInDb(14, 'edit_current', true);
    expect(result).toMatchObject({ error: expect.stringContaining('ревизию') });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('не подтверждает запись по одному HTTP 200 без persistence', async () => {
    fetchMock.mockResolvedValueOnce(projectResponse()).mockResolvedValueOnce(Response.json({ id: 14, revision: 6 }));
    const result = await rewriteButtonNavigationInDb(14, 'edit_current', true);
    expect(result).toMatchObject({ status: 200, outcome: 'unknown', plan: { changed: 1 } });
    expect(result).not.toHaveProperty('applied', true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('при конкурентном сохранении сообщает о конфликте без повторного PUT', async () => {
    fetchMock.mockResolvedValueOnce(projectResponse()).mockResolvedValueOnce(new Response('Конфликт', { status: 409 }));
    const result = await rewriteButtonNavigationInDb(14, 'edit_current', true);
    expect(result).toMatchObject({ status: 409, outcome: 'error', plan: { changed: 1 } });
    expect(result).not.toHaveProperty('applied', true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
