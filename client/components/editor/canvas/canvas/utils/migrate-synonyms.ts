/** @fileoverview Однократный перенос устаревших синонимов в текстовые триггеры. */
import { Node } from '@shared/schema';
import { nanoid } from 'nanoid';

/**
 * Переносит синонимы в триггеры и очищает устаревший список у источника.
 * @param nodes - Узлы текущего листа.
 * @param otherNodes - Узлы остальных листов для проверки уже перенесённых синонимов.
 * @returns Узлы текущего листа с недостающими текстовыми триггерами.
 */
export function migrateSynonymsToTextTriggers(nodes: Node[], otherNodes: Node[] = []): Node[] {
  const result = [...nodes];
  const triggers = [...nodes, ...otherNodes].filter(node => node.type === 'text_trigger');
  const newTriggers: Node[] = [];

  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    const synonyms: string[] = (node.data as any)?.synonyms || [];
    if (node.data?.synonymsMigrated || synonyms.length === 0) continue;

    const matchMode = (node.data as any)?.matchMode || 'exact';

    for (const synonym of new Set(synonyms)) {
      if (!synonym.trim()) continue;

      // Проверяем: уже есть text_trigger для этого синонима и этого узла?
      const alreadyExists = triggers.some(({ data }) =>
        (data.autoTransitionTo === node.id || data.sourceNodeId === node.id) &&
        Array.isArray(data.textSynonyms) && data.textSynonyms.includes(synonym)
      );

      if (alreadyExists) continue;

      // Считаем смещение по Y: учитываем уже существующие триггеры + только что созданные
      const existingCount =
        nodes.filter(n =>
          n.type === 'text_trigger' &&
          (n.data as any).autoTransitionTo === node.id
        ).length +
        newTriggers.filter(n =>
          (n.data as any).autoTransitionTo === node.id
        ).length;

      const triggerNode: Node = {
        id: `migrated-trigger-${nanoid(8)}`,
        type: 'text_trigger',
        position: {
          x: Math.max(20, node.position.x - 360),
          y: node.position.y + existingCount * 120,
        },
        data: {
          sourceNodeId: node.id,
          textSynonyms: [synonym],
          textMatchType: matchMode === 'fuzzy' ? 'contains' : matchMode,
          autoTransitionTo: node.id,
          synonyms: [],
          buttons: [],
          keyboardType: 'none',
          oneTimeKeyboard: false,
          resizeKeyboard: true,
          markdown: false,
          formatMode: 'none',
          isPrivateOnly: false,
          adminOnly: false,
          requiresAuth: false,
          showInMenu: true,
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
        } as any,
      };

      newTriggers.push(triggerNode);
    }

    result[index] = {
      ...result[index],
      data: {
        ...node.data,
        synonymsMigrated: true,
        synonyms: [],
      },
    };
  }

  return [...result, ...newTriggers];
}
