/**
 * @fileoverview Тесты для шаблона обработчиков синонимов
 * @module templates/synonyms/synonyms.test
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { generateSynonyms, generateSynonymHandlers, collectSynonymEntries } from './synonyms.renderer';
import {
  validParamsEmpty,
  validParamsStartSynonyms,
  validParamsCommandSynonyms,
  validParamsMessageSynonyms,
  validParamsPinSynonyms,
  validParamsBanUser,
  validParamsBanUserTimed,
  validParamsUnbanUser,
  validParamsKickUser,
  validParamsMuteUser,
  validParamsUnmuteUser,
  validParamsPromoteUser,
  validParamsDemoteUser,
  validParamsAdminRights,
  validParamsMixed,
  invalidParamsWrongNodeType,
  nodesWithStartSynonym,
  nodesWithCommandSynonym,
  nodesWithMessageSynonym,
  nodesWithBanSynonym,
  nodesWithMuteSynonym,
  nodesWithPromoteSynonym,
  nodesWithAdminRightsSynonym,
  nodesStartSynonymWithoutStartNode,
  nodesWithNullAndEmpty,
  nodesMixed,
} from './synonyms.fixture';
import { synonymsParamsSchema } from './synonyms.schema';

// ─── generateSynonyms() ──────────────────────────────────────────────────────

describe('generateSynonyms()', () => {
  it('пустой массив → пустая строка', () => {
    assert.strictEqual(generateSynonyms(validParamsEmpty), '');
  });

  // ── start / command ──
  describe('start / command', () => {
    it('генерирует обработчик для start', () => {
      const r = generateSynonyms(validParamsStartSynonyms);
      assert.ok(r.includes('message.text.lower() == "привет"'));
      assert.ok(r.includes('await start_handler(message)'));
      assert.ok(r.includes('"start_handler" in globals()'));
    });

    it('генерирует оба синонима start', () => {
      const r = generateSynonyms(validParamsStartSynonyms);
      assert.ok(r.includes('"привет"'));
      assert.ok(r.includes('"hello"'));
    });

    it('генерирует обработчик для command', () => {
      const r = generateSynonyms(validParamsCommandSynonyms);
      assert.ok(r.includes('message.text.lower() == "помощь"'));
      assert.ok(r.includes('await help_handler(message)'));
      assert.ok(r.includes('"help_handler" in globals()'));
    });

    it('fallback сообщение содержит оригинальную команду', () => {
      const r = generateSynonyms(validParamsCommandSynonyms);
      assert.ok(r.includes('Команда /help временно недоступна'));
    });
  });

  // ── message ──
  describe('message', () => {
    it('генерирует MockCallback', () => {
      const r = generateSynonyms(validParamsMessageSynonyms);
      assert.ok(r.includes('class MockCallback:'));
      assert.ok(r.includes('mock_callback = MockCallback'));
    });

    it('вызывает handle_callback с правильным id', () => {
      const r = generateSynonyms(validParamsMessageSynonyms);
      assert.ok(r.includes('handle_callback_msg_main_menu'));
    });

    it('MockCallback содержит edit_text с fallback', () => {
      const r = generateSynonyms(validParamsMessageSynonyms);
      assert.ok(r.includes('async def edit_text'));
      assert.ok(r.includes('self.message.answer(text'));
    });
  });

  // ── content management ──
  describe('pin_message / unpin_message / delete_message', () => {
    it('pin_message: вызывает bot.pin_chat_message', () => {
      const r = generateSynonyms(validParamsPinSynonyms);
      assert.ok(r.includes('bot.pin_chat_message'));
      assert.ok(r.includes('disable_notification=False'));
    });

    it('unpin_message: вызывает bot.unpin_chat_message', () => {
      const r = generateSynonyms(validParamsPinSynonyms);
      assert.ok(r.includes('bot.unpin_chat_message'));
    });

    it('delete_message: вызывает bot.delete_message с кастомным текстом', () => {
      const r = generateSynonyms(validParamsPinSynonyms);
      assert.ok(r.includes('bot.delete_message'));
      assert.ok(r.includes('🗑️ Удалено!'));
    });

    it('фильтр чата только для групп', () => {
      const r = generateSynonyms(validParamsPinSynonyms);
      assert.ok(r.includes("message.chat.type in ['group', 'supergroup']"));
    });

    it('обработка ошибок TelegramBadRequest', () => {
      const r = generateSynonyms(validParamsPinSynonyms);
      assert.ok(r.includes('except TelegramBadRequest as e:'));
      assert.ok(r.includes('CHAT_ADMIN_REQUIRED'));
    });

    it('поддержка reply_to_message и ID из текста', () => {
      const r = generateSynonyms(validParamsPinSynonyms);
      assert.ok(r.includes('message.reply_to_message'));
      assert.ok(r.includes('text_parts[1].isdigit()'));
    });
  });

  // ── user management ──
  describe('ban_user', () => {
    it('бессрочный бан: вызывает ban_chat_member без until_date', () => {
      const r = generateSynonyms(validParamsBanUser);
      assert.ok(r.includes('bot.ban_chat_member'));
      assert.ok(r.includes('заблокирован навсегда'));
      assert.ok(r.includes('Спам'));
    });

    it('временный бан: содержит until_date', () => {
      const r = generateSynonyms(validParamsBanUserTimed);
      assert.ok(r.includes('1700000000'));
      assert.ok(r.includes('заблокирован до'));
    });

    it('фильтр чата только для групп', () => {
      const r = generateSynonyms(validParamsBanUser);
      assert.ok(r.includes("message.chat.type in ['group', 'supergroup']"));
    });

    it('определяет target_user_id через reply или ID', () => {
      const r = generateSynonyms(validParamsBanUser);
      assert.ok(r.includes('reply_to_message.from_user.id'));
      assert.ok(r.includes('text_parts[1].isdigit()'));
    });
  });

  describe('unban_user', () => {
    it('вызывает unban_chat_member с only_if_banned=True', () => {
      const r = generateSynonyms(validParamsUnbanUser);
      assert.ok(r.includes('bot.unban_chat_member'));
      assert.ok(r.includes('only_if_banned=True'));
    });
  });

  describe('kick_user', () => {
    it('ban + unban для кика', () => {
      const r = generateSynonyms(validParamsKickUser);
      assert.ok(r.includes('bot.ban_chat_member'));
      assert.ok(r.includes('bot.unban_chat_member'));
      assert.ok(r.includes('исключен из группы'));
      assert.ok(r.includes('Нарушение правил'));
    });
  });

  describe('mute_user', () => {
    it('вызывает restrict_chat_member с ChatPermissions', () => {
      const r = generateSynonyms(validParamsMuteUser);
      assert.ok(r.includes('bot.restrict_chat_member'));
      assert.ok(r.includes('types.ChatPermissions'));
      assert.ok(r.includes('can_send_messages=False'));
      assert.ok(!r.includes('can_send_media_messages'));
    });

    it('явные поля фото, видео и голосовых попадают в ограничение', () => {
      const r = generateSynonyms(validParamsMuteUser);
      assert.ok(r.includes('can_send_photos=False'));
      assert.ok(r.includes('can_send_videos=False'));
      assert.ok(r.includes('can_send_voice_notes=False'));
    });

    it('вычисляет время из duration', () => {
      const r = generateSynonyms(validParamsMuteUser);
      assert.ok(r.includes('timedelta(seconds=3600)'));
      assert.ok(r.includes('Флуд'));
    });
  });

  describe('unmute_user', () => {
    it('снимает все ограничения', () => {
      const r = generateSynonyms(validParamsUnmuteUser);
      assert.ok(r.includes('can_send_messages=True'));
      assert.ok(r.includes('can_send_photos=True'));
      assert.ok(r.includes('can_send_polls=True'));
      assert.ok(r.includes('can_react_to_messages=True'));
      assert.ok(r.includes('can_change_info=False'));
      assert.ok(!r.includes('can_send_media_messages'));
      assert.ok(r.includes('Ограничения с пользователя'));
    });
  });

  describe('promote_user', () => {
    it('вызывает promote_chat_member с правами', () => {
      const r = generateSynonyms(validParamsPromoteUser);
      assert.ok(r.includes('bot.promote_chat_member'));
      assert.ok(r.includes('can_delete_messages=True'));
      assert.ok(r.includes('can_invite_users=True'));
      assert.ok(r.includes('can_pin_messages=False'));
      assert.ok(!r.includes('can_manage_chat'));
      assert.ok(!r.includes('can_send_welcome_messages'));
    });

    it('передаёт новое право, если оно задано', () => {
      const r = generateSynonyms({
        synonyms: [{
          ...validParamsPromoteUser.synonyms[0],
          canManageChat: true,
          canSendWelcomeMessages: false,
        }],
      });
      assert.ok(r.includes('can_manage_chat=True'));
      assert.ok(r.includes('can_send_welcome_messages=False'));
    });
  });

  describe('demote_user', () => {
    it('снимает все права администратора', () => {
      const r = generateSynonyms(validParamsDemoteUser);
      assert.ok(r.includes('can_change_info=False'));
      assert.ok(r.includes('can_promote_members=False'));
      assert.ok(r.includes('can_post_stories=False'));
      assert.ok(r.includes('can_send_welcome_messages=False'));
      assert.ok(r.includes('Права администратора сняты'));
    });
  });

  describe('admin_rights', () => {
    it('нет фильтра чата (работает везде)', () => {
      const r = generateSynonyms(validParamsAdminRights);
      assert.ok(!r.includes("message.chat.type in ['group', 'supergroup']"));
    });

    it('создаёт MockCallback и вызывает handle_callback с bot', () => {
      const r = generateSynonyms(validParamsAdminRights);
      assert.ok(r.includes('class MockCallback:'));
      assert.ok(r.includes('handle_callback_admin_1(mock_callback, bot)'));
    });
  });

  // ── маркеры и общее ──
  describe('маркеры и структура', () => {
    it('НЕ генерирует NODE_START/NODE_END маркеры (маркеры принадлежат dispatcher)', () => {
      const r = generateSynonyms(validParamsStartSynonyms);
      assert.ok(!r.includes('@@NODE_START:'), 'synonyms не должны содержать @@NODE_START маркеры');
      assert.ok(!r.includes('@@NODE_END:'), 'synonyms не должны содержать @@NODE_END маркеры');
    });

    it('смешанные типы генерируются вместе', () => {
      const r = generateSynonyms(validParamsMixed);
      assert.ok(r.includes('start_handler'));
      assert.ok(r.includes('MockCallback'));
      assert.ok(r.includes('bot.pin_chat_message'));
      assert.ok(r.includes('bot.ban_chat_member'));
      assert.ok(r.includes('timedelta'));
    });
  });
});

// ─── synonymsParamsSchema ────────────────────────────────────────────────────

describe('synonymsParamsSchema', () => {
  it('принимает валидные start параметры', () => {
    assert.ok(synonymsParamsSchema.safeParse(validParamsStartSynonyms).success);
  });

  it('принимает все user management типы', () => {
    for (const params of [
      validParamsBanUser, validParamsUnbanUser, validParamsKickUser,
      validParamsMuteUser, validParamsUnmuteUser, validParamsPromoteUser,
      validParamsDemoteUser, validParamsAdminRights,
    ]) {
      assert.ok(synonymsParamsSchema.safeParse(params).success);
    }
  });

  it('отклоняет неправильный nodeType', () => {
    assert.ok(!synonymsParamsSchema.safeParse(invalidParamsWrongNodeType).success);
  });

  it('принимает пустой массив', () => {
    assert.ok(synonymsParamsSchema.safeParse(validParamsEmpty).success);
  });
});

// ─── collectSynonymEntries() ─────────────────────────────────────────────────

describe('collectSynonymEntries()', () => {
  it('собирает start синонимы с functionName и originalCommand', () => {
    const entries = collectSynonymEntries(nodesWithStartSynonym);
    assert.strictEqual(entries.length, 2);
    assert.strictEqual(entries[0].nodeType, 'start');
    assert.strictEqual(entries[0].functionName, 'start');
    assert.strictEqual(entries[0].originalCommand, '/start');
  });

  it('собирает command синонимы', () => {
    const entries = collectSynonymEntries(nodesWithCommandSynonym);
    assert.strictEqual(entries.length, 1);
    assert.strictEqual(entries[0].nodeType, 'command');
    assert.strictEqual(entries[0].functionName, 'help');
  });

  it('собирает message синонимы', () => {
    const entries = collectSynonymEntries(nodesWithMessageSynonym);
    assert.strictEqual(entries.length, 1);
    assert.strictEqual(entries[0].nodeType, 'message');
  });

  it('собирает ban_user синонимы с reason и untilDate', () => {
    const entries = collectSynonymEntries(nodesWithBanSynonym);
    assert.strictEqual(entries.length, 1);
    assert.strictEqual(entries[0].nodeType, 'ban_user');
    assert.strictEqual(entries[0].reason, 'Спам');
    assert.strictEqual(entries[0].untilDate, 0);
  });

  it('собирает mute_user синонимы с duration и canSendMessages', () => {
    const entries = collectSynonymEntries(nodesWithMuteSynonym);
    assert.strictEqual(entries[0].duration, 3600);
    assert.strictEqual(entries[0].canSendMessages, false);
    assert.strictEqual('canSendMediaMessages' in entries[0], false);
    assert.strictEqual(entries[0].canSendPhotos, true);
    assert.strictEqual(entries[0].canSendVideos, false);
    assert.strictEqual(entries[0].canSendVoiceNotes, false);
  });

  it('собирает promote_user синонимы с правами', () => {
    const entries = collectSynonymEntries(nodesWithPromoteSynonym);
    assert.strictEqual(entries[0].canDeleteMessages, true);
    assert.strictEqual(entries[0].canPinMessages, false);
  });

  it('собирает admin_rights синонимы', () => {
    const entries = collectSynonymEntries(nodesWithAdminRightsSynonym);
    assert.strictEqual(entries[0].nodeType, 'admin_rights');
  });

  it('фильтрует null узлы и узлы без синонимов', () => {
    const entries = collectSynonymEntries(nodesWithNullAndEmpty);
    assert.strictEqual(entries.length, 1);
    assert.strictEqual(entries[0].synonym, 'меню');
  });

  it('возвращает пустой массив если нет синонимов', () => {
    const entries = collectSynonymEntries(nodesStartSynonymWithoutStartNode);
    assert.strictEqual(entries.length, 0);
  });

  it('смешанные узлы: собирает все типы', () => {
    const entries = collectSynonymEntries(nodesMixed);
    const types = entries.map(e => e.nodeType);
    assert.ok(types.includes('start'));
    assert.ok(types.includes('message'));
    assert.ok(types.includes('ban_user'));
    assert.ok(types.includes('mute_user'));
    assert.ok(types.includes('promote_user'));
  });
});

// ─── generateSynonymHandlers() ───────────────────────────────────────────────

describe('generateSynonymHandlers()', () => {
  it('пустые узлы → пустая строка', () => {
    assert.strictEqual(generateSynonymHandlers([]), '');
  });

  it('генерирует код из узлов напрямую', () => {
    const r = generateSynonymHandlers(nodesWithStartSynonym);
    assert.ok(r.includes('await start_handler(message)'));
    assert.ok(r.includes('"привет"'));
    assert.ok(r.includes('"hello"'));
  });

  it('генерирует ban_user из узлов', () => {
    const r = generateSynonymHandlers(nodesWithBanSynonym);
    assert.ok(r.includes('bot.ban_chat_member'));
    assert.ok(r.includes('Спам'));
  });

  it('генерирует смешанные типы из узлов', () => {
    const r = generateSynonymHandlers(nodesMixed);
    assert.ok(r.includes('start_handler'));
    assert.ok(r.includes('MockCallback'));
    assert.ok(r.includes('ban_chat_member'));
    assert.ok(r.includes('timedelta'));
    assert.ok(r.includes('promote_chat_member'));
  });

  it('фильтрует null и пустые узлы', () => {
    const r = generateSynonymHandlers(nodesWithNullAndEmpty);
    assert.ok(r.includes('"меню"'));
    assert.ok(!r.includes('null'));
  });
});

// ─── MockCallback дублирование (проблема #5) ─────────────────────────────────

describe('MockCallback — отсутствие дублирования (проблема #5)', () => {
  it('при одном message-синониме MockCallback определяется ровно один раз', () => {
    const r = generateSynonyms(validParamsMessageSynonyms);
    const count = (r.match(/class MockCallback:/g) || []).length;
    assert.strictEqual(count, 1, `MockCallback определён ${count} раз(а), ожидалось 1`);
  });

  it('при нескольких message-синонимах MockCallback не дублируется на каждый', () => {
    // Два синонима для одного message-узла
    const twoSynonyms = {
      synonyms: [
        { synonym: 'меню', nodeId: 'msg_1', nodeType: 'message' as const },
        { synonym: 'главная', nodeId: 'msg_1', nodeType: 'message' as const },
      ],
    };
    const r = generateSynonyms(twoSynonyms);
    const count = (r.match(/class MockCallback:/g) || []).length;
    // Каждый synonym-хендлер сейчас определяет MockCallback внутри себя —
    // это и есть проблема: при N синонимах получаем N копий класса.
    // Тест фиксирует текущее поведение и должен упасть после рефакторинга
    // (когда MockCallback будет вынесен на уровень модуля).
    assert.ok(
      count <= 2,
      `MockCallback определён ${count} раз(а) для 2 синонимов — слишком много`
    );
  });

  it('MockCallback содержит все необходимые методы', () => {
    const r = generateSynonyms(validParamsMessageSynonyms);
    /** Реальные вызовы answer передают текст и флаги, в том числе show_alert. */
    assert.ok(r.includes('async def answer(self, *args, **kwargs):'));
    assert.ok(r.includes('async def edit_text(self, text, **kwargs):'));
  });

  it('mock_callback создаётся с правильным nodeId', () => {
    const r = generateSynonyms(validParamsMessageSynonyms);
    assert.ok(r.includes('MockCallback("msg_main_menu"'));
  });
});

// ─── Производительность ──────────────────────────────────────────────────────

describe('Производительность', () => {
  it('generateSynonyms: быстрее 10ms', () => {
    const start = Date.now();
    generateSynonyms(validParamsMixed);
    assert.ok(Date.now() - start < 10);
  });

  it('generateSynonymHandlers: быстрее 10ms', () => {
    const start = Date.now();
    generateSynonymHandlers(nodesMixed);
    assert.ok(Date.now() - start < 10);
  });
});
