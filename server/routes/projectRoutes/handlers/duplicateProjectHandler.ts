/**
 * @fileoverview Хендлер дублирования проекта
 *
 * Этот модуль предоставляет функцию для обработки запросов на создание
 * полной копии существующего проекта-источника. Токен бота НЕ копируется
 * (два бота не могут работать на одном токене), ответ отдаётся безопасным
 * DTO без секретов (botToken, sessionId).
 *
 * @module projectRoutes/handlers/duplicateProjectHandler
 */

import type { Request, Response } from "express";
import { durableProjectCreation } from "./project-creation-durable";
import { storage } from "../../../storages/storage";
import type { StorageBotProjectInput } from "../../../storages/storageTypes";
import { getOwnerIdFromRequest } from "../../../telegram/auth-middleware";
import { ensureContentTable } from "../../../services/content-table";
import { broadcastProjectsChanged } from "../../../terminal/broadcastProjectsChanged";
import { toProjectListItem } from "../project-list-dto";
import { exportBuiltinApiSettings } from "../../../api-collections/builtin-transfer";
import { createProjectWithCollections, prepareProjectTransfer } from "../../../api-collections/project-transfer";
import { exportCollections } from "../../../api-collections/store";

/**
 * Считает количество узлов и листов в data проекта
 *
 * @param data - Поле data проекта (структура листов или плоский список нод)
 * @returns Объект с количеством узлов и листов
 */
function countNodesAndSheets(data: unknown): { nodeCount: number; sheetsCount: number } {
    let nodeCount = 0;
    let sheetsCount = 0;
    if (data && typeof data === "object") {
        const d = data as any;
        if (Array.isArray(d.sheets)) {
            sheetsCount = d.sheets.length;
            nodeCount = d.sheets.reduce((sum: number, s: any) => sum + (s.nodes?.length || 0), 0);
        } else if (Array.isArray(d.nodes)) {
            sheetsCount = 1;
            nodeCount = d.nodes.length;
        }
    }
    return { nodeCount, sheetsCount };
}

/**
 * Обрабатывает запрос на дублирование проекта
 *
 * @function duplicateProjectHandler
 * @param {Request} req - Объект запроса
 * @param {Response} res - Объект ответа
 * @returns {Promise<void>}
 */
export async function duplicateProjectHandler(req: Request, res: Response): Promise<void> {
    try {
        const ownerId = getOwnerIdFromRequest(req);

        // Гостям дублирование проектов запрещено
        if (ownerId === null) {
            res.status(401).json({ message: "Требуется авторизация через Telegram" });
            return;
        }

        const sourceId = Number(req.params.id);
        const source = await storage.getBotProject(sourceId);
        if (!source) {
            res.status(404).json({ message: "Проект-источник не найден" });
            return;
        }

        await durableProjectCreation(req, res, ownerId, "duplicate_project", async () => {
        // Имя из тела запроса (если непустая строка), иначе «{имя источника} (копия)»
        const requestedName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
        const name = requestedName.length > 0 ? requestedName : `${source.name} (копия)`;

        // botToken НЕ копируем — копия создаётся без токена
        const projectData: StorageBotProjectInput = {
            name,
            data: structuredClone(source.data),
            /** Копия проекта сохраняет настройки для будущих ботов. */
            defaultLaunchMode: source.defaultLaunchMode,
            /** Общие параметры обработчиков и автоперезапуска также сохраняются в копии. */
            defaultSleepMode: source.defaultSleepMode,
            defaultAutoRestart: source.defaultAutoRestart,
            defaultMaxRestartAttempts: source.defaultMaxRestartAttempts,
            /** Копия не разделяет объект настроек с исходным проектом. */
            botSettingDefaults: structuredClone(source.botSettingDefaults),
            ownerId,
            sessionId: null,
        };

        /** Пользовательские документы получают новые ID, общая схема переносится только выбором полей. */
        const [settings, documents] = await Promise.all([exportBuiltinApiSettings(sourceId), exportCollections(sourceId)]);
        const { collections } = prepareProjectTransfer(undefined, documents);
        const project = settings.length || collections.length
            ? await createProjectWithCollections(projectData, collections, settings)
            : await storage.createBotProject(projectData);
        const persistence = { confirmed: true, method: 'returning', projectId: project.id, revision: project.revision };
        await res.locals.actionRequestCheckpoint?.({ id: project.id, name: project.name, revision: project.revision, persistence });

        // Создаём таблицу _content для нового проекта
        try {
            await ensureContentTable(project.id);
        } catch (err) {
            console.error(`[duplicateProjectHandler] Ошибка создания _content для проекта ${project.id}:`, err);
        }

        // Live-обновление списка проектов владельца во всех открытых вкладках
        try {
            broadcastProjectsChanged(ownerId, "created");
        } catch (err) {
            console.error(`[duplicateProjectHandler] Ошибка broadcast projects-changed для владельца ${ownerId}:`, err);
        }

        const { nodeCount, sheetsCount } = countNodesAndSheets(project.data);
        res.status(201).json({ ...toProjectListItem(project, nodeCount, sheetsCount), revision: project.revision, effect: "application", outcome: "saved", persistence });
        });
    } catch (error) {
        res.status(500).json({ message: "Не удалось дублировать проект" });
    }
}
