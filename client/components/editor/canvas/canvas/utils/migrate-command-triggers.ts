/**
 * @fileoverview Миграция узлов start/command в узлы command_trigger при загрузке листа
 *
 * При загрузке листа проверяет узлы типа `start` и `command` на наличие поля `data.command`.
 * Если команда заполнена и соответствующего `command_trigger` ещё нет — создаёт его.
 * Это обеспечивает совместимость: старые листы без `command_trigger` узлов
 * автоматически получают их при открытии.
 *
 * @module canvas/utils/migrate-command-triggers
 */

import { Node } from '@shared/schema';
import { nanoid } from 'nanoid';

/**
 * Размещает команду рядом с исходной нодой с учётом соседних триггеров.
 * @param node - Источник команды.
 * @param nodes - Узлы текущего листа.
 * @param appendedTriggers - Уже добавленные триггеры.
 * @returns Позиция нового узла.
 */
function getCommandTriggerPosition(node: Node, nodes: Node[], appendedTriggers: Node[]): { x: number; y: number } {
  const linkedTextTriggersCount =
    nodes.filter((n) => n.type === 'text_trigger' && (n.data as any).autoTransitionTo === node.id).length +
    appendedTriggers.filter((n) => n.type === 'text_trigger' && (n.data as any).autoTransitionTo === node.id).length;

  const linkedCommandTriggersCount =
    nodes.filter((n) => n.type === 'command_trigger' && (n.data as any).sourceNodeId === node.id).length +
    appendedTriggers.filter((n) => n.type === 'command_trigger' && (n.data as any).sourceNodeId === node.id).length;

  return {
    x: Math.max(20, node.position.x - 360),
    y: node.position.y - ((linkedTextTriggersCount > 0 ? linkedCommandTriggersCount + 1 : linkedCommandTriggersCount) * 120),
  };
}

/**
 * Однократно переносит устаревшие команды, сохраняя пользовательские триггеры и их переходы.
 * @param nodes - Узлы текущего листа.
 * @param otherNodes - Узлы остальных листов для проверки перенесённых триггеров.
 * @returns Узлы листа с отметками миграции и недостающими командами.
 */
export function migrateCommandsToCommandTriggers(nodes: Node[], otherNodes: Node[] = []): Node[] {
  const result = [...nodes];
  const triggers = [...nodes, ...otherNodes].filter(node => node.type === 'command_trigger');
  const newTriggers: Node[] = [];

  for (const [index, node] of nodes.entries()) {
    if (node.type === 'command_trigger' || node.type === 'text_trigger') continue;
    const command = node.data?.command;
    if (typeof command !== 'string' || !command.trim() || node.data.commandTriggerMigrated) continue;

    /** Отметка нужна и для уже связанной команды, чтобы её удаление переживало перезагрузку. */
    result[index] = { ...node, data: { ...node.data, commandTriggerMigrated: true } };
    const alreadyExists = triggers.some(({ data }) =>
      data.sourceNodeId === node.id || data.autoTransitionTo === node.id ||
      (!data.sourceNodeId && data.command === command && (data.deepLinkParam || '') === (node.data.deepLinkParam || ''))
    );
    if (alreadyExists) continue;

    const triggerNode: Node = {
      id: `cmd-trigger-${nanoid(8)}`,
      type: 'command_trigger',
      position: getCommandTriggerPosition(node, nodes, newTriggers),
      data: {
        command,
        deepLinkParam: node.data.deepLinkParam,
        description: (node.data as any).description || '',
        showInMenu: true,
        isPrivateOnly: false,
        autoTransitionTo: node.id,
        /** Стабильная ссылка на исходный узел — используется для проверки дублирования.
         *  Не меняется при последующих миграциях (в отличие от autoTransitionTo). */
        sourceNodeId: node.id,
        synonyms: [],
        buttons: [],
        keyboardType: 'none',
        oneTimeKeyboard: false,
        resizeKeyboard: true,
        markdown: false,
        formatMode: 'none',
        adminOnly: false,
        requiresAuth: false,
        enableAutoTransition: false,
        collectUserInput: false,
        saveToDatabase: false,
        allowSkip: false,
        appendVariable: false,
        variableFilters: {},
        enableUserActions: false,
        silentAction: false,
        allowsMultipleAnswers: false,
        anonymousVoting: true,
        allowMultipleSelection: false,
        inputRequired: true,
        responseType: 'text',
        responseOptions: [],
        conditionalMessages: [],
        enableConditionalMessages: false,
        customParameters: [],
        options: [],
        attachedMedia: [],
        messageIdSource: 'last_message',
        userIdSource: 'last_message',
        mapService: 'custom',
        mapZoom: 15,
        showDirections: false,
        generateMapPreview: true,
        inputType: 'text',
        inputButtonType: 'inline',
        canChangeInfo: false,
        canDeleteMessages: false,
        canBanUsers: false,
        canInviteUsers: false,
        canPinMessages: false,
        canAddAdmins: false,
        canRestrictMembers: false,
        canPromoteMembers: false,
        canManageVideoChats: false,
        canManageTopics: false,
        isAnonymous: false,
        canSendMessages: true,
        canSendAudios: false,
        canSendDocuments: false,
        canSendPhotos: false,
        canSendVideos: false,
        canSendVideoNotes: false,
        canSendVoiceNotes: false,
        canReactToMessages: false,
        canSendPolls: true,
        canSendOtherMessages: true,
        canAddWebPagePreviews: true,
        canChangeGroupInfo: true,
        canInviteUsers2: true,
        canPinMessages2: true,
        adminUserIdSource: 'last_message',
        can_manage_chat: false,
        can_post_messages: false,
        can_edit_messages: false,
        can_delete_messages: false,
        can_post_stories: false,
        can_edit_stories: false,
        can_delete_stories: false,
        can_manage_video_chats: false,
        can_restrict_members: false,
        can_promote_members: false,
        can_change_info: false,
        can_invite_users: false,
        can_pin_messages: false,
        can_manage_topics: false,
        is_anonymous: false,
        can_manage_direct_messages: false,
        can_manage_tags: false,
        can_send_welcome_messages: false,
        adminChatIdSource: 'current_chat',
        textSynonyms: [],
        textMatchType: 'exact',
      } as any,
    };

    newTriggers.push(triggerNode);
  }

  return [...result, ...newTriggers];
}
