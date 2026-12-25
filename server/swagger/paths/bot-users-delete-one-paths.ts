/**
 * @fileoverview OpenAPI: DELETE /api/projects/{projectId}/users/{userId}.
 * @module server/swagger/paths/bot-users-delete-one-paths
 */

import { z } from "zod";
import { deleteVariableCommand } from "../../../shared/delete-variable-command";
import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import {
  MessageErrorSchema,
  SetupRequiredSchema,
  UnauthorizedSchema,
} from "../schemas/common";
import { DeleteBotUserSuccessSchema } from "../schemas/bot-users";
import {
  BotUsersItemParamsSchema,
  BotUsersDeleteQuerySchema,
} from "../schemas/bot-users-params";
import { ProjectsCookiesSchema, ProjectsAuthHeadersSchema } from "../schemas/projects";
import {
  BOT_USERS_FORBIDDEN_EXAMPLE,
  BOT_USER_DELETE_OK_EXAMPLE,
} from "./bot-users-examples";

/**
 * Регистрирует удаление одного пользователя бота.
 * @param registry - Реестр zod-to-openapi
 * @param cookieSecurity - Session cookie / Bearer PAT
 * @returns void
 */
export function registerBotUsersDeleteOnePaths(
  registry: OpenAPIRegistry,
  cookieSecurity: Array<Record<string, string[]>>,
): void {
  /** Удаление ключей не меняет переписку и требует явного выбора бота. */
  registry.registerPath({
    method: "delete",
    path: "/api/projects/{projectId}/users/{userId}/variables",
    tags: ["project-users"],
    summary: "Удалить одну или все переменные пользователя",
    description: "Укажите tokenId и либо key, либо all=true. Служебные ключи состояния диалога защищены. " +
      "Поле notified показывает наличие подписчика Redis. При invalidated=false сброс Redis не подтверждён.",
    security: cookieSecurity,
    request: {
      cookies: ProjectsCookiesSchema,
      headers: ProjectsAuthHeadersSchema,
      params: BotUsersItemParamsSchema,
      body: { required: true, content: { "application/json": {
        schema: deleteVariableCommand, example: { tokenId: 7, key: "city" },
      } } },
    },
    responses: {
      200: { description: "Переменные удалены", content: { "application/json": {
        schema: z.object({ deleted: z.literal(true), notified: z.boolean(), invalidated: z.boolean() }),
      } } },
      400: { description: "Некорректный запрос", content: { "application/json": { schema: MessageErrorSchema } } },
      401: { description: "Требуется вход", content: { "application/json": { schema: UnauthorizedSchema } } },
      403: { description: "Нет доступа", content: { "application/json": { schema: MessageErrorSchema } } },
      404: { description: "Контакт не найден", content: { "application/json": { schema: MessageErrorSchema } } },
      429: { description: "Слишком много запросов", content: { "application/json": { schema: MessageErrorSchema } } },
      500: { description: "Ошибка записи", content: { "application/json": { schema: MessageErrorSchema } } },
      503: { description: "Сервис не настроен", content: { "application/json": { schema: SetupRequiredSchema } } },
    },
  });
  registry.registerPath({
    method: "delete",
    path: "/api/projects/{projectId}/users/{userId}",
    tags: ["project-users"],
    summary: "Удалить одного пользователя и его сообщения",
    description:
      "**UI:** удаление пользователя в редакторе.\n\n" +
      "Удаляет сообщения и карточку контакта. Обязательно укажите tokenId одного бота либо allBots=true для всего проекта.\n\n" +
      "Не путать с `DELETE /api/projects/{id}/users` — wipe всех пользователей.\n\n" +
      "```bash\n" +
      "curl -s -X DELETE 'http://localhost:5000/api/projects/42/users/123456789?tokenId=7' \\\n" +
      "  -b cookies.txt\n" +
      "```",
    security: cookieSecurity,
    request: {
      cookies: ProjectsCookiesSchema,
      headers: ProjectsAuthHeadersSchema,
      params: BotUsersItemParamsSchema,
      query: BotUsersDeleteQuerySchema,
    },
    responses: {
      200: {
        description: "Успешное удаление",
        content: {
          "application/json": {
            schema: DeleteBotUserSuccessSchema,
            example: BOT_USER_DELETE_OK_EXAMPLE,
          },
        },
      },
      400: {
        description: "Нужна ровно одна область удаления",
        content: { "application/json": { schema: MessageErrorSchema } },
      },
      401: {
        description: "Нет session cookie и Bearer PAT",
        content: {
          "application/json": {
            schema: UnauthorizedSchema,
            example: { error: "UNAUTHORIZED" },
          },
        },
      },
      403: {
        description: "Нет доступа к проекту",
        content: {
          "application/json": {
            schema: MessageErrorSchema,
            example: BOT_USERS_FORBIDDEN_EXAMPLE,
          },
        },
      },
      404: {
        description: "Пользователь не найден",
        content: { "application/json": { schema: MessageErrorSchema } },
      },
      503: {
        description: "Сервис не настроен (setupGuard)",
        content: { "application/json": { schema: SetupRequiredSchema } },
      },
    },
  });
}
