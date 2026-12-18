/** @fileoverview Общие проверки HTTP-обработчиков отключения и удаления карточки без реального клиента Telegram. */
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { ProjectTelegramBrokerError } from '../../bots/project-telegram-broker-client';

/** Зависимости обработчика, подменённые в тестовом приложении. */
interface AccountMocks {
  /** Изменение карточки внутри проекта. */
  disconnect: Mock;
  /** Команда закрытия клиента Telegram. */
  broker: Mock;
  /** Прерывание незаконченного телефонного входа. */
  cancelPhone: Mock;
  /** Запрет от хранилища при активном боте. */
  Busy: new () => Error;
}

/**
 * Проверяет одинаковые правила обоих маршрутов через локальный HTTP-сервер.
 * @param base - Получение адреса после запуска сервера
 * @param mocks - Изолированные зависимости тестовой группы
 */
export function checkAccountDisconnection(base: () => string, mocks: AccountMocks) {
  describe.each(['disconnect', 'delete'])('POST /:accountId/%s', action => {
    beforeEach(() => {
      vi.stubEnv('PROJECT_TELEGRAM_ACCOUNTS_ENABLED', '1');
      mocks.disconnect.mockReset().mockImplementation(async (_project, _account, _action, close) => {
        await close();
        return true;
      });
      mocks.broker.mockReset().mockResolvedValue({ disconnected: true });
    });

    /**
     * Отправляет подтверждение только на тестовый сервер с указанной личностью.
     * @param headers - Изменения браузерного контекста
     * @param body - Тело с подтверждением действия
     * @param account - Номер карточки в URL
     * @returns Ответ маршрута
     */
    function send(headers: Record<string, string> = {}, body: unknown = { confirm: true }, account = '12') {
      return fetch(`${base()}/api/projects/9/telegram-accounts/${account}/${action}`, {
        method: 'POST', body: JSON.stringify(body), headers: {
          'content-type': 'application/json', 'sec-fetch-site': 'same-origin',
          'x-test-actor': '100', 'x-test-session': '100', ...headers,
        },
      });
    }

    it('отказывает участнику, администратору, агенту и запросам без личного входа владельца', async () => {
      expect((await send({ 'x-test-actor': '200', 'x-test-session': '200' })).status).toBe(403);
      expect((await send({ 'x-test-admin': '1' })).status).toBe(403);
      expect((await send({ 'x-test-agent': '1' })).status).toBe(403);
      expect((await send({ 'x-test-session': '' })).status).toBe(403);
      expect((await send({ 'sec-fetch-site': 'cross-site' })).status).toBe(403);
      expect(mocks.disconnect).not.toHaveBeenCalled();
      expect(mocks.cancelPhone).not.toHaveBeenCalled();
    });

    it('принимает только явное подтверждение и проверенный номер карточки', async () => {
      for (const body of [{}, { confirm: false }, { confirm: 'true' }, { confirm: true, accountId: 99 }]) {
        expect((await send({}, body)).status).toBe(400);
      }
      expect((await send({}, { confirm: true }, '12oops')).status).toBe(400);
      expect(mocks.disconnect).not.toHaveBeenCalled();
      expect(mocks.broker).not.toHaveBeenCalled();
    });

    it('закрывает клиент именно этой карточки и прекращает вход после успеха', async () => {
      const response = await send();
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toContain('no-store');
      expect(await response.json()).toEqual({ success: true });
      expect(mocks.disconnect).toHaveBeenCalledExactlyOnceWith(9, 12, action, expect.any(Function));
      expect(mocks.broker).toHaveBeenCalledExactlyOnceWith('disconnect', { accountId: 12 });
      expect(mocks.cancelPhone).toHaveBeenCalledExactlyOnceWith('100:9:12');
    });

    it('пропускает брокер, если карточка без сессии', async () => {
      mocks.disconnect.mockResolvedValueOnce(true);
      expect((await send()).status).toBe(200);
      expect(mocks.broker).not.toHaveBeenCalled();
    });

    it('различает отсутствие карточки и занятость бота без закрытия сессии', async () => {
      mocks.disconnect.mockResolvedValueOnce(false).mockRejectedValueOnce(new mocks.Busy());
      expect((await send()).status).toBe(404);
      expect((await send()).status).toBe(409);
      expect(mocks.broker).not.toHaveBeenCalled();
      expect(mocks.cancelPhone).not.toHaveBeenCalled();
    });

    it('возвращает отказ при недоступности брокера без преждевременной отмены входа', async () => {
      mocks.broker.mockRejectedValueOnce(new ProjectTelegramBrokerError('BROKER_UNAVAILABLE'));
      expect((await send()).status).toBe(503);
      expect(mocks.cancelPhone).not.toHaveBeenCalled();
    });

    it('отличает уже закрытый клиент от некорректного ответа брокера', async () => {
      mocks.broker.mockResolvedValueOnce({ disconnected: 'false' }).mockResolvedValueOnce({ disconnected: false });
      expect((await send()).status).toBe(503);
      expect(mocks.cancelPhone).not.toHaveBeenCalled();
      expect((await send()).status).toBe(200);
      expect(mocks.cancelPhone).toHaveBeenCalledTimes(1);
    });

    it('не передаёт ошибку хранилища в ответ пользователю', async () => {
      mocks.disconnect.mockRejectedValueOnce(new Error('внутренняя тестовая ошибка'));
      const response = await send();
      expect(response.status).toBe(500);
      expect(await response.text()).not.toContain('внутренняя тестовая ошибка');
      expect(mocks.cancelPhone).not.toHaveBeenCalled();
    });

    it('блокирует повторное изменение до ответа брокера и снимает блокировку после ошибки', async () => {
      let reject!: (error: Error) => void;
      mocks.broker.mockImplementationOnce(() => new Promise((_resolve, fail) => { reject = fail; }));
      const first = send();
      try {
        await vi.waitFor(() => expect(mocks.broker).toHaveBeenCalledTimes(1));
        expect((await send()).status).toBe(409);
        expect(mocks.disconnect).toHaveBeenCalledTimes(1);
      } finally {
        reject?.(new ProjectTelegramBrokerError('BROKER_UNAVAILABLE'));
      }
      expect((await first).status).toBe(503);
      expect((await send()).status).toBe(200);
      expect(mocks.cancelPhone).toHaveBeenCalledTimes(1);
    });
  });
}
