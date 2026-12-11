/**
 * @fileoverview Хендлер остановки бота
 *
 * Этот модуль предоставляет функцию для обработки запросов
 * на остановку бота для указанного проекта.
 * Проверка доступа выполняется middleware requireProjectAccess.
 *
 * @module botManagement/handlers/botStopHandler
 */

import type { Request, Response } from 'express';
import { stopBot } from '../../../bots/stopBot';
import { storage } from '../../../storages/storage';
import { setBotDesiredStatus } from '../../../bots/setBotDesiredStatus';
import { requiresBotCommandFence } from '../../../bots/resolveBotCommandFence';

/**
 * Нормализует tokenId из тела запроса.
 * Принимает число, числовую строку или строку вида "token_42" — возвращает число.
 * @param raw - Сырое значение tokenId из body
 * @returns Числовой ID или undefined если не удалось распарсить
 */
function parseTokenId(raw: unknown): number | undefined {
    if (typeof raw === 'number' && !isNaN(raw)) return raw;
    if (typeof raw === 'string') {
        let digitStart = raw.length;
        while (digitStart > 0) {
            const character = raw.charAt(digitStart - 1);
            if (character < '0' || character > '9') break;
            digitStart--;
        }
        if (digitStart < raw.length) return parseInt(raw.slice(digitStart), 10);
    }
    return undefined;
}

/**
 * Обрабатывает запрос на остановку бота
 *
 * @function handleBotStop
 * @param {Request} req - Объект запроса Express
 * @param {Response} res - Объект ответа Express
 * @returns {Promise<void>}
 *
 * @description
 * Останавливает бота с указанным идентификатором токена.
 * Поддерживает tokenId как число, строку "42" или "token_42".
 */
export async function handleBotStop(req: Request, res: Response): Promise<void> {
    try {
        const projectId = parseInt(req.params.id);

        const tokenId = parseTokenId(req.body.tokenId);

        if (!tokenId) {
            res.status(400).json({ message: "Требуется ID токена" });
            return;
        }

        const tokenRow = await storage.getBotToken(tokenId);
        if (!tokenRow) {
            res.status(404).json({ message: "Токен не найден" });
            return;
        }
        if (tokenRow.projectId !== projectId) {
            res.status(403).json({ message: "Токен не принадлежит этому проекту" });
            return;
        }

        const instance = await storage.getBotInstanceByToken(tokenId);
        /** Отдельный исполнитель запускается через сохранённый экземпляр. Без него остановка уже выполнена. */
        if (!instance && requiresBotCommandFence()) {
            res.json({ message: "Бот уже остановлен" });
            return;
        }
        /** Передаём версию именно этого запроса, чтобы не остановить более новый запуск. */
        const expectedDesiredGeneration = instance ? await setBotDesiredStatus(instance.id, 'stopped') : undefined;
        if (expectedDesiredGeneration === null) {
            res.status(409).json({ message: "Экземпляр бота изменился. Повторите остановку." });
            return;
        }
        const result = expectedDesiredGeneration === undefined
            ? await stopBot(projectId, tokenId)
            : await stopBot(projectId, tokenId, { expectedDesiredGeneration });
        if (result.success) {
            res.json({ message: "Бот успешно остановлен" });
        } else {
            res.status(500).json({ message: result.error || "Не удалось остановить бота" });
        }
    } catch (error) {
        res.status(500).json({ message: "Не удалось остановить бота" });
    }
}
