/**
 * @fileoverview Хендлер создания проекта
 *
 * Этот модуль предоставляет функцию для обработки запросов
 * на создание нового проекта.
 *
 * @module projectRoutes/handlers/createProjectHandler
 */

import type { Request, Response } from "express";
import { durableProjectCreation } from "./project-creation-durable";
import { insertBotProjectSchema } from "@shared/schema";
import { z } from "zod";
import { storage } from "../../../storages/storage";
import type { StorageBotProjectInput } from "../../../storages/storageTypes";
import { getOwnerIdFromRequest } from "../../../telegram/auth-middleware";
import { ensureContentTable } from "../../../services/content-table";
import { broadcastProjectsChanged } from "../../../terminal/broadcastProjectsChanged";
import { CollectionImportError } from "@shared/api-collections/types";
import { createProjectWithCollections, prepareProjectTransfer } from "../../../api-collections/project-transfer";

/**
 * Обрабатывает запрос на создание проекта
 *
 * @function createProjectHandler
 * @param {Request} req - Объект запроса
 * @param {Response} res - Объект ответа
 * @returns {Promise<void>}
 */
export async function createProjectHandler(req: Request, res: Response): Promise<void> {
    try {
        const ownerId = getOwnerIdFromRequest(req);

        // Гостям создание проектов запрещено
        if (ownerId === null) {
            res.status(401).json({ message: "Требуется авторизация через Telegram" });
            return;
        }

        const { ownerId: _ignored, ...bodyData } = req.body ?? {};
        const validatedData = insertBotProjectSchema.parse(bodyData) as StorageBotProjectInput;
        /** Проверяем весь перенос перед запуском долговременной операции создания. */
        const transfer = prepareProjectTransfer(validatedData.data, bodyData.apiCollections);

        const projectData: StorageBotProjectInput = {
            ...validatedData,
            data: transfer.data,
            ownerId,
            sessionId: null,
        };

        await durableProjectCreation(req, res, ownerId, "create_project", async () => {
        /** Сохраняет настройки встроенных операций в одной транзакции со сценарием. */
        const project = transfer.collections.length || transfer.settings.length
            ? await createProjectWithCollections(projectData, transfer.collections, transfer.settings)
            : await storage.createBotProject(projectData);
        const persistence = { confirmed: true, method: 'returning', projectId: project.id, revision: project.revision };
        await res.locals.actionRequestCheckpoint?.({ id: project.id, name: project.name, revision: project.revision, persistence });

        // Создаём таблицу _content для нового проекта
        try {
            await ensureContentTable(project.id);
        } catch (err) {
            console.error(`[createProjectHandler] Ошибка создания _content для проекта ${project.id}:`, err);
        }

        // Live-обновление списка проектов владельца во всех открытых вкладках
        try {
            broadcastProjectsChanged(ownerId, 'created');
        } catch (err) {
            console.error(`[createProjectHandler] Ошибка broadcast projects-changed для владельца ${ownerId}:`, err);
        }

        res.status(201).json({ ...project, effect: "application", outcome: "saved", persistence });
        });
    } catch (error) {
        if (error instanceof CollectionImportError) {
            res.status(error.status).json({ message: error.message, code: error.code, pointer: error.pointer });
        } else if (error instanceof z.ZodError) {
            res.status(400).json({ message: "Неверные данные", errors: error.issues });
        } else {
            res.status(500).json({ message: "Не удалось создать проект" });
        }
    }
}
