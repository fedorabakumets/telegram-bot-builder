/** @fileoverview Проверка HTTP-маршрутов паузы и продолжения без настоящего подключения Telegram. */
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  ProjectTelegramAccountAuthorizationRequiredError, ProjectTelegramAccountCutoverActiveError,
} from '../../database/project-telegram-accounts-store';

/** Зависимости стенда, общие с проверками удаления. */
interface PauseMocks {
  /** Переключение доступности сохранённой сессии. */ pause: Mock;
  /** Отдельная операция очистки данных. */ disconnect: Mock;
  /** Приватный клиент Telegram. */ broker: Mock;
  /** Отмена телефонного входа. */ cancelPhone: Mock;
  /** Отказ при запущенном боте. */ Busy: new () => Error;
}

/**
 * Проверяет обе команды через маршруты локального приложения.
 * @param base - Адрес тестового сервера.
 * @param mocks - Заменённые зависимости брокера и хранилища.
 */
export function checkAccountPause(base: () => string, mocks: PauseMocks) {
  describe('Пауза аккаунта', () => {
    beforeEach(() => {
      vi.stubEnv('PROJECT_TELEGRAM_ACCOUNTS_ENABLED', '1');
      mocks.pause.mockReset().mockImplementation(async (_project, _account, paused, close) => {
        if (paused) await close();
        return true;
      });
      mocks.broker.mockReset().mockResolvedValue({ disconnected: true });
    });

    /**
     * Отправляет имитацию личного запроса владельца.
     * @param action - Операция из пути.
     * @param headers - Изменения признаков авторизации.
     * @param body - Тело запроса.
     * @returns Ответ Express.
     */
    function send(action: string, headers: Record<string, string> = {}, body: unknown = {}) {
      return fetch(`${base()}/api/projects/9/telegram-accounts/12/${action}`, {
        method: 'POST', body: JSON.stringify(body), headers: {
          'content-type': 'application/json', 'sec-fetch-site': 'same-origin',
          'x-test-actor': '100', 'x-test-session': '100', ...headers,
        },
      });
    }

    it.each(['pause', 'resume'])('ограничивает %s личным входом владельца и пустым объектом', async action => {
      expect((await send(action, { 'x-test-actor': '200', 'x-test-session': '200' })).status).toBe(403);
      for (const header of ['x-test-admin', 'x-test-agent', 'sec-fetch-site']) {
        expect((await send(action, { [header]: 'cross-site' })).status).toBe(403);
      }
      expect((await send(action, { 'x-test-session': '' })).status).toBe(403);
      expect((await send(action, {}, { accountId: 99 })).status).toBe(400);
      expect(mocks.pause).not.toHaveBeenCalled();
    });

    it.each(['pause', 'resume'])('выполняет %s без вызова очистки данных', async action => {
      const response = await send(action);
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toContain('no-store');
      expect(await response.json()).toEqual({ success: true });
      expect(mocks.pause).toHaveBeenCalledExactlyOnceWith(9, 12, action === 'pause', expect.any(Function));
      if (action === 'pause') expect(mocks.broker).toHaveBeenCalledExactlyOnceWith('disconnect', { accountId: 12 });
      else expect(mocks.broker).not.toHaveBeenCalled();
      expect(mocks.disconnect).not.toHaveBeenCalled();
      expect(mocks.cancelPhone).not.toHaveBeenCalled();
    });

    it('различает отсутствие карточки, отказ операции и внутреннюю ошибку', async () => {
      mocks.pause.mockResolvedValueOnce(false).mockRejectedValueOnce(new mocks.Busy())
        .mockRejectedValueOnce(new ProjectTelegramAccountAuthorizationRequiredError())
        .mockRejectedValueOnce(new ProjectTelegramAccountCutoverActiveError())
        .mockRejectedValueOnce(new Error('внутренняя ошибка'));
      expect((await send('pause')).status).toBe(404);
      for (let i = 0; i < 3; i++) expect((await send('pause')).status).toBe(409);
      const result = await send('pause');
      expect(result.status).toBe(500);
      expect(await result.text()).not.toContain('внутренняя ошибка');
      expect(mocks.broker).not.toHaveBeenCalled();
    });

    it('блокирует продолжение до ответа и снимает блокировку после сбоя', async () => {
      let finish!: (value: unknown) => void;
      mocks.broker.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
      const pause = send('pause');
      try {
        await vi.waitFor(() => expect(mocks.broker).toHaveBeenCalledTimes(1));
        expect((await send('resume')).status).toBe(409);
      } finally {
        finish?.({ disconnected: 'false' });
      }
      expect((await pause).status).toBe(503);
      mocks.broker.mockResolvedValueOnce({ disconnected: false });
      expect((await send('pause')).status).toBe(200);
    });
  });
}
