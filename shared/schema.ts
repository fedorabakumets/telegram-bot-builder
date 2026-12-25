/**
 * @fileoverview Главная схема базы данных (старый файл, подлежит рефакторингу)
 * @deprecated Постепенно переносится в shared/schema/tables/
 */

// Экспорт из новых модулей
export { telegramUsers, insertTelegramUserSchema } from "./schema/tables/telegram-users";
export type { TelegramUser, InsertTelegramUser } from "./schema/tables/telegram-users";

export { botProjects, insertBotProjectSchema } from "./schema/tables/bot-projects";
export type { BotProject, InsertBotProject } from "./schema/tables/bot-projects";
/** Каталог описаний внешних API, доступных проекту. */
export { projectApiCollections } from "./schema/tables/project-api-collections";

export { botTokens, insertBotTokenSchema } from "./schema/tables/bot-tokens";
export type { BotToken, InsertBotToken } from "./schema/tables/bot-tokens";
/** Проектные Telegram-аккаунты и связи с ботами. */
export { projectTelegramAccounts, projectTelegramAccountBots } from "./schema/tables/project-telegram-accounts";

export { botInstances, insertBotInstanceSchema } from "./schema/tables/bot-instances";
export type { BotInstance, InsertBotInstance } from "./schema/tables/bot-instances";

export { botTemplates, insertBotTemplateSchema } from "./schema/tables/bot-templates";
export type { BotTemplate, InsertBotTemplate } from "./schema/tables/bot-templates";

export { mediaFiles, insertMediaFileSchema } from "./schema/tables/media-files";
export type { MediaFile, InsertMediaFile } from "./schema/tables/media-files";

export { botUsers, insertBotUserSchema } from "./schema/tables/bot-users";
export type { BotUser, InsertBotUser } from "./schema/tables/bot-users";
export type { UserBotData } from "./schema/user-bot-data";

export { botGroups, insertBotGroupSchema } from "./schema/tables/bot-groups";
export { chatAccess } from './schema/tables/chat-access';
export { chatAccessCheckJobs } from './schema/tables/chat-access-check-jobs';
export type { BotGroup, InsertBotGroup } from "./schema/tables/bot-groups";

export { groupMembers, insertGroupMemberSchema } from "./schema/tables/group-members";
export type { GroupMember, InsertGroupMember } from "./schema/tables/group-members";

export { userTelegramSettings, insertUserTelegramSettingsSchema } from "./schema/tables/user-telegram-settings";
export type { UserTelegramSettings, InsertUserTelegramSettings } from "./schema/tables/user-telegram-settings";

export { botMessages, botMessageMedia, insertBotMessageSchema, insertBotMessageMediaSchema } from "./schema/tables/bot-messages";
export type { BotMessage, InsertBotMessage, BotMessageMedia, InsertBotMessageMedia } from "./schema/tables/bot-messages";

export { messageActivityDaily } from "./schema/tables/message-activity-daily";
export type { MessageActivityDaily, InsertMessageActivityDaily } from "./schema/tables/message-activity-daily";

export { buttonSchema } from "./schema/tables/button-schema";
export type { Button } from "./schema/tables/button-schema";

export { nodeSchema } from "./schema/tables/node-schema";
export type { Node } from "./schema/tables/node-schema";

export { sheetViewStateSchema, canvasSheetSchema, botDataWithSheetsSchema, botDataSchema } from "./schema/tables/bot-sheets";
export type { SheetViewState, CanvasSheet, BotDataWithSheets, BotData } from "./schema/tables/bot-sheets";

export { sendMessageSchema } from "./schema/tables/additional-schemas";
export type { SendMessage, ComponentDefinition } from "./schema/tables/additional-schemas";

export { botLogs, insertBotLogSchema } from "./schema/tables/bot-logs";
export type { BotLog, InsertBotLog } from "./schema/tables/bot-logs";

export { botLaunchHistory, insertBotLaunchHistorySchema } from "./schema/tables/bot-launch-history";
export type { BotLaunchHistory, InsertBotLaunchHistory } from "./schema/tables/bot-launch-history";

export { projectCollaborators } from "./schema/tables/project-collaborators";
export type { ProjectCollaborator, InsertProjectCollaborator } from "./schema/tables/project-collaborators";

export { userProjectArchives } from "./schema/tables/user-project-archives";
export type { UserProjectArchive, InsertUserProjectArchive } from "./schema/tables/user-project-archives";

export { appSettings } from "./schema/tables/app-settings";
export type { AppSetting, InsertAppSetting } from "./schema/tables/app-settings";

export { broadcasts, broadcastResults, insertBroadcastSchema, insertBroadcastResultSchema, broadcastFiltersSchema } from "./schema/tables/broadcasts";
export type { Broadcast, InsertBroadcast, BroadcastResult, InsertBroadcastResult, BroadcastFilters } from "./schema/tables/broadcasts";

export { broadcastCampaigns, insertBroadcastCampaignSchema, broadcastCampaignStatusSchema } from "./schema/tables/broadcast-campaigns";
export type { BroadcastCampaign, InsertBroadcastCampaign, BroadcastCampaignStatus } from "./schema/tables/broadcast-campaigns";

export { botEnvVariables, insertBotEnvVariableSchema } from "./schema/tables/bot-env-variables";
export type { BotEnvVariable, InsertBotEnvVariable } from "./schema/tables/bot-env-variables";

export { botTables, botTableColumns, botTableRows, insertBotTableSchema, insertBotTableColumnSchema, insertBotTableRowSchema } from "./schema/tables/bot-tables";
export type { BotTable, InsertBotTable, BotTableColumn, InsertBotTableColumn, BotTableRow, InsertBotTableRow } from "./schema/tables/bot-tables";

export { workerProcesses, insertWorkerProcessSchema } from "./schema/tables/worker-processes";
export type { WorkerProcess, InsertWorkerProcess } from "./schema/tables/worker-processes";

export { projectVersions, insertProjectVersionSchema } from "./schema/tables/project-versions";
export type { ProjectVersion, InsertProjectVersion } from "./schema/tables/project-versions";

/** Экспортируем целевую таблицу внешнего ключа agent_tokens.connection_id при создании БД. */
export { agentConnections } from "./schema/tables/agent-connections";
export { agentTokens, insertAgentTokenSchema } from "./schema/tables/agent-tokens";
export type { AgentToken, InsertAgentToken } from "./schema/tables/agent-tokens";

export { storageConfigs } from "./schema/tables/storage-configs";
export type { StorageConfig, InsertStorageConfig } from "./schema/tables/storage-configs";

export { botBuilds } from "./schema/tables/bot-builds";
export type { BotBuild, InsertBotBuild } from "./schema/tables/bot-builds";

export { mediaFileTokens } from "./schema/tables/media-file-tokens";
export type { MediaFileToken, InsertMediaFileToken } from "./schema/tables/media-file-tokens";

export { supportThreads, supportMessages, supportAttachments } from "./schema/tables/support-chat";
export type { SupportThread, SupportMessage, InsertSupportMessage, SupportAttachment } from "./schema/tables/support-chat";

export type TelegramUserDB = typeof telegramUsersTable.$inferSelect;

// Импорты для обратной совместимости
import { telegramUsers as telegramUsersTable } from "./schema/tables/telegram-users";
