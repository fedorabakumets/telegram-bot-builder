/** @fileoverview Пробный запуск одной HTTP-операции без обращения к движку сценариев. */
import type { Request, Response } from 'express';
import { HttpTestConfigError, resolveHttpTestRequest } from './request-config';
import { HttpTestTransportError, runHttpTestTransport } from './transport';
import { prepareHttpTestResponse } from './response';
import { httpRequestTestInputSchema } from './input';

/** Безопасные статусы собственного API для отказов транспорта. */
const transportStatus = { DESTINATION_BLOCKED: 400, INVALID_REQUEST: 400, TIMEOUT: 504, ABORTED: 502, NETWORK_ERROR: 502 };

/**
 * Включает изолированное выполнение запроса с подменяемыми зависимостями для тестов.
 * @param getBotToken - Чтение подключения с обязательной проверкой принадлежности ниже.
 * @param send - Транспорт единственного сетевого запроса.
 * @returns Обработчик пробного запроса.
 */
export function createHttpRequestTestHandler(
  getBotToken: (id: number) => Promise<{ /** Проект подключения. */ projectId: number; /** Секрет для Telegram. */ token: string } | undefined>,
  send = runHttpTestTransport,
) {
  return async (req: Request, res: Response): Promise<void> => {
    res.setHeader('Cache-Control', 'no-store');
    const parsed = httpRequestTestInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ code: 'INVALID_HTTP_CONFIG', message: 'Проверьте настройки и тестовые переменные запроса.' });
      return;
    }

    const abort = new AbortController();
    const onClose = () => { if (!res.writableEnded) abort.abort(); };
    res.on('close', onClose);
    try {
      const { tokenId, data, variables } = parsed.data;
      const token = tokenId === undefined ? undefined : await getBotToken(tokenId);
      if (tokenId !== undefined && (!token || token.projectId !== Number(req.params.id) || !token.token)) {
        res.status(404).json({ code: 'BOT_NOT_FOUND', message: 'Подключение бота не найдено в этом проекте.' });
        return;
      }

      const { secrets, ...request } = resolveHttpTestRequest(data, variables, token?.token);
      const started = performance.now();
      const result = await send(request, abort.signal);
      if (abort.signal.aborted) return;
      if (result.truncated) {
        res.status(413).json({ code: 'RESPONSE_TOO_LARGE', message: 'Ответ превышает допустимый размер для предпросмотра.' });
        return;
      }
      res.json({
        status: result.status,
        durationMs: Math.round(performance.now() - started),
        capturedAt: new Date().toISOString(),
        ...prepareHttpTestResponse(result.body, secrets),
      });
    } catch (error) {
      if (abort.signal.aborted) return;
      if (error instanceof HttpTestConfigError) {
        res.status(400).json({ code: error.code, message: error.message });
      } else if (error instanceof HttpTestTransportError) {
        res.status(transportStatus[error.code]).json({ code: error.code, message: error.message });
      } else {
        res.status(500).json({ code: 'HTTP_TEST_FAILED', message: 'Не удалось проверить запрос.' });
      }
    } finally {
      res.off('close', onClose);
    }
  };
}
