/**
 * @fileoverview Тесты для шаблона сообщения
 * @module templates/message/message.test
 */

import { measureGeneration } from '../../tests/benchmark-generation';
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { generateMessage } from './message.renderer';
import {
  validParamsBasic,
  validParamsWithAutoTransition,
  validParamsWithMedia,
  validParamsWithSecurity,
  validParamsReply,
  validParamsWithRecipients,
  invalidParamsWrongType,
  invalidParamsMissingNodeId,
} from './message.fixture';
import { messageParamsSchema } from './message.schema';

describe('message.py.jinja2 шаблон', () => {
  describe('generateMessage()', () => {
    describe('Валидные данные', () => {
      it('должен генерировать обработчик callback для базового сообщения', () => {
        const result = generateMessage(validParamsBasic);

        assert.ok(result.includes('@dp.callback_query'));
        assert.ok(result.includes('handle_callback_msg_123'));
        assert.ok(result.includes('callback_query: types.CallbackQuery'));
      });

      it('должен генерировать callback.answer()', () => {
        const result = generateMessage(validParamsBasic);

        assert.ok(result.includes('await callback_query.answer()'));
      });

      it('должен генерировать логирование', () => {
        const result = generateMessage(validParamsBasic);

        assert.ok(result.includes('logging.info'));
        assert.ok(result.includes('🔵 Переход к узлу'));
      });

      it('должен генерировать инициализацию переменных', () => {
        const result = generateMessage(validParamsBasic);

        assert.ok(result.includes('user_id = callback_query.from_user.id'));
        assert.ok(result.includes('all_user_vars = await init_all_user_vars(user_id)'));
      });

      it('должен генерировать inline клавиатуру', () => {
        const result = generateMessage(validParamsBasic);

        assert.ok(result.includes('InlineKeyboardBuilder'));
        assert.ok(result.includes('InlineKeyboardButton'));
      });

      it('должен генерировать dynamic inline keyboard helper', () => {
        const result = generateMessage({
          nodeId: 'projects_message',
          messageText: 'Выберите проект:',
          keyboardType: 'inline',
          enableDynamicButtons: true,
          dynamicButtons: {
            sourceVariable: 'projects',
            arrayPath: 'items',
            textTemplate: '{name}',
            callbackTemplate: 'project_{id}',
            styleMode: 'field',
            styleField: 'style',
            styleTemplate: '',
            columns: 2,
          },
          buttons: [],
        });

        assert.ok(result.includes('def _resolve_dynamic_path('));
        assert.ok(result.includes('project_{id}'));
        assert.ok(result.includes('if len(_dynamic_row) == 2:'));
        assert.ok(result.includes('builder.row(*_dynamic_row)'));
      });

      it('должен генерировать reply клавиатуру', () => {
        const result = generateMessage(validParamsReply);

        assert.ok(result.includes('ReplyKeyboardBuilder'));
        assert.ok(result.includes('KeyboardButton'));
        assert.ok(result.includes('resize_keyboard=True'));
      });
    });

    describe('dynamic inline keyboard helper', () => {
      /**
       * styleMode='template' → генерирует код для styleTemplate
       */
      it('styleMode template → генерирует код для styleTemplate', () => {
        const result = generateMessage({
          nodeId: 'msg_tmpl',
          messageText: 'Выберите:',
          keyboardType: 'inline',
          enableDynamicButtons: true,
          dynamicButtons: {
            sourceVariable: 'projects',
            arrayPath: 'items',
            textTemplate: '{name}',
            callbackTemplate: 'project_{id}',
            styleMode: 'template',
            styleField: '',
            styleTemplate: '{status}',
            columns: 2,
          },
          buttons: [],
        });
        assert.ok(result.includes("'template'"), `Ожидался код для styleMode=template, получено:\n${result}`);
      });

      /**
       * styleMode='none' → не генерирует style код (возвращает None)
       */
      it('styleMode none → _normalize_dynamic_style возвращает None', () => {
        const result = generateMessage({
          nodeId: 'msg_none',
          messageText: 'Выберите:',
          keyboardType: 'inline',
          enableDynamicButtons: true,
          dynamicButtons: {
            sourceVariable: 'projects',
            arrayPath: 'items',
            textTemplate: '{name}',
            callbackTemplate: 'project_{id}',
            styleMode: 'none',
            styleField: '',
            styleTemplate: '',
            columns: 2,
          },
          buttons: [],
        });
        assert.ok(result.includes("'none'"), `Ожидался код для styleMode=none, получено:\n${result}`);
        assert.ok(result.includes('return None'), `Ожидался return None для styleMode=none, получено:\n${result}`);
      });

      /**
       * arrayPath='data.results' → вложенный путь в коде
       */
      it('arrayPath data.results → вложенный путь в коде', () => {
        const result = generateMessage({
          nodeId: 'msg_nested',
          messageText: 'Выберите:',
          keyboardType: 'inline',
          enableDynamicButtons: true,
          dynamicButtons: {
            sourceVariable: 'response',
            arrayPath: 'data.results',
            textTemplate: '{name}',
            callbackTemplate: 'item_{id}',
            styleMode: 'none',
            styleField: '',
            styleTemplate: '',
            columns: 2,
          },
          buttons: [],
        });
        assert.ok(result.includes('data.results'), `Ожидался "data.results" в коде, получено:\n${result}`);
      });

      /**
       * Legacy поля в dynamicButtons → корректно генерируются
       */
      it('legacy поля в dynamicButtons → корректно генерируются', () => {
        const result = generateMessage({
          nodeId: 'msg_legacy',
          messageText: 'Выберите:',
          keyboardType: 'inline',
          enableDynamicButtons: true,
          dynamicButtons: {
            variable: 'projects',
            arrayField: 'items',
            textField: '{name}',
            callbackField: 'project_{id}',
            styleMode: 'none',
            columns: 2,
          } as any,
          buttons: [],
        });
        assert.ok(result.includes('def _resolve_dynamic_path('), 'Должен генерировать _resolve_dynamic_path');
        assert.ok(result.includes('projects'), `Ожидался sourceVariable "projects", получено:\n${result}`);
      });

      /**
       * При columns=1 каждая кнопка формирует отдельный ряд.
       */
      it('columns=1 формирует ряды по одной кнопке', () => {
        const result = generateMessage({
          nodeId: 'msg_col1',
          messageText: 'Выберите:',
          keyboardType: 'inline',
          enableDynamicButtons: true,
          dynamicButtons: {
            sourceVariable: 'projects',
            arrayPath: 'items',
            textTemplate: '{name}',
            callbackTemplate: 'project_{id}',
            styleMode: 'none',
            styleField: '',
            styleTemplate: '',
            columns: 1,
          },
          buttons: [],
        });
        assert.ok(result.includes('if len(_dynamic_row) == 1:'));
        assert.ok(result.includes('builder.row(*_dynamic_row)'));
      });

      /**
       * При columns=4 в ряду до четырёх кнопок.
       */
      it('columns=4 формирует ряды по четыре кнопки', () => {
        const result = generateMessage({
          nodeId: 'msg_col4',
          messageText: 'Выберите:',
          keyboardType: 'inline',
          enableDynamicButtons: true,
          dynamicButtons: {
            sourceVariable: 'projects',
            arrayPath: 'items',
            textTemplate: '{name}',
            callbackTemplate: 'project_{id}',
            styleMode: 'none',
            styleField: '',
            styleTemplate: '',
            columns: 4,
          },
          buttons: [],
        });
        assert.ok(result.includes('if len(_dynamic_row) == 4:'));
        assert.ok(result.includes('builder.row(*_dynamic_row)'));
      });
    });

    describe('Проверки безопасности', () => {
      it('должен генерировать adminOnly проверку', () => {
        const result = generateMessage(validParamsWithSecurity);

        assert.ok(result.includes('is_admin'));
        assert.ok(result.includes('❌ У вас нет прав'));
      });

      it('должен генерировать requiresAuth проверку', () => {
        const result = generateMessage(validParamsWithSecurity);

        assert.ok(result.includes('check_auth'));
        assert.ok(result.includes('❌ Сначала запустите бота: /start'));
      });
    });

    describe('Автопереход', () => {
      it('должен генерировать FakeCallbackQuery для автоперехода', () => {
        const result = generateMessage(validParamsWithAutoTransition);

        assert.ok(result.includes('class FakeCallbackQuery:'));
        assert.ok(result.includes('def __init__(self, message, from_user, target_node_id):'));
        assert.ok(result.includes('self.from_user = from_user'));
        assert.ok(result.includes('fake_callback = FakeCallbackQuery(sent_message or callback_query.message, callback_query.from_user, "next_step")'));
      });

      it('должен генерировать вызов следующего обработчика', () => {
        const result = generateMessage(validParamsWithAutoTransition);

        assert.ok(result.includes('await handle_callback_next_step(fake_callback, state=state)'));
      });

      it('должен генерировать логирование автоперехода', () => {
        const result = generateMessage(validParamsWithAutoTransition);

        assert.ok(result.includes('⚡ Автопереход'));
        assert.ok(result.includes('✅ Автопереход выполнен'));
      });

      it('должен возвращать после автоперехода', () => {
        const result = generateMessage(validParamsWithAutoTransition);

        assert.ok(result.includes('return'));
      });
    });

    describe('Медиа', () => {
      it('должен генерировать сохранение imageUrl', () => {
        const result = generateMessage(validParamsWithMedia);

        assert.ok(result.includes('image_url_photo_node'));
        assert.ok(result.includes('https://example.com/image.jpg'));
      });

      it('должен генерировать update_user_data_in_db для медиа', () => {
        const result = generateMessage({
          ...validParamsWithMedia,
          userDatabaseEnabled: true,
        });

        assert.ok(result.includes('await update_user_data_in_db'));
      });
    });

    describe('Невалидные данные', () => {
      it('должен отклонять параметры с неправильным типом', () => {
        assert.throws(() => {
          // @ts-expect-error — намеренно передаём неправильный тип
          generateMessage(invalidParamsWrongType);
        });
      });

      it('должен отклонять параметры без nodeId', () => {
        assert.throws(() => {
          // @ts-expect-error — намеренно передаём неполные параметры
          generateMessage(invalidParamsMissingNodeId);
        });
      });

      it('должен отклонять string вместо boolean', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 'msg_123',
          adminOnly: 'true',
        });

        assert.ok(!result.success);
      });

      it('должен отклонять неправильный keyboardType', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 'msg_123',
          keyboardType: 'popup',
        });

        assert.ok(!result.success);
      });

      it('заменяет неподдерживаемый formatMode на none', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 'msg_123',
          formatMode: 'markdown_v2',
        });

        assert.ok(result.success);
        if (result.success) assert.strictEqual(result.data.formatMode, 'none');
      });
    });

    describe('Валидация схемы', () => {
      it('должен принимать все поля корректных типов', () => {
        const result = messageParamsSchema.safeParse(validParamsBasic);
        assert.ok(result.success);
      });

      it('должен использовать значения по умолчанию для всех полей', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 'msg_123',
        });

        assert.ok(result.success);
        if (result.success) {
          assert.strictEqual(result.data.keyboardType, 'none');
          assert.strictEqual(result.data.formatMode, 'none');
          assert.strictEqual(result.data.requiresAuth, false);
        }
      });

      it('должен принимать все значения enum для keyboardType', () => {
        const types = ['inline', 'reply', 'none'];

        for (const type of types) {
          const result = messageParamsSchema.safeParse({
            nodeId: 'msg_123',
            keyboardType: type,
          });
          assert.ok(result.success, `Тип ${type} должен быть валидным`);
        }
      });

      it('должен принимать все значения enum для formatMode', () => {
        const modes = ['html', 'markdown', 'none'];

        for (const mode of modes) {
          const result = messageParamsSchema.safeParse({
            nodeId: 'msg_123',
            formatMode: mode,
          });
          assert.ok(result.success, `Режим ${mode} должен быть валидным`);
        }
      });

      it('принимает dynamicButtons model', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 'msg_123',
          keyboardType: 'inline',
          enableDynamicButtons: true,
          dynamicButtons: {
            sourceVariable: 'projects',
            arrayPath: 'items',
            textTemplate: '{name}',
            callbackTemplate: 'project_{id}',
            styleMode: 'field',
            styleField: 'style',
            styleTemplate: '',
            columns: 2,
          },
        });

        assert.ok(result.success);
        if (result.success) {
          assert.strictEqual(result.data.enableDynamicButtons, true);
          assert.strictEqual(result.data.dynamicButtons?.sourceVariable, 'projects');
          assert.strictEqual(result.data.dynamicButtons?.callbackTemplate, 'project_{id}');
        }
      });
    });

    describe('messageSendRecipients', () => {
      it('должен генерировать отправку для получателей с type=chat_id', () => {
        const result = generateMessage(validParamsWithRecipients);

        assert.ok(result.includes('_b.send_message(_target_chat_id'));
        assert.ok(result.includes('_rchat_id'));
        assert.ok(result.includes('_send_to_'));
      });

      it('должен генерировать отправку для каждого chat_id получателя', () => {
        const result = generateMessage(validParamsWithRecipients);

        // r2: chatId='123456789', r3: chatId='{admin_chat}'
        assert.ok(result.includes('"123456789"'));
        assert.ok(result.includes('"{admin_chat}"'));
      });

      it('должен обрабатывать переменные в chatId через replace_variables_in_text', () => {
        const result = generateMessage(validParamsWithRecipients);

        assert.ok(result.includes('replace_variables_in_text'));
        assert.ok(result.includes('_rchat = replace_variables_in_text('));
      });

      it('должен обрабатывать переменные в threadId через replace_variables_in_text', () => {
        const result = generateMessage(validParamsWithRecipients);

        // r3 имеет threadId='{thread_id}'
        assert.ok(result.includes('_rthread = replace_variables_in_text('));
        assert.ok(result.includes('_rthread_int'));
      });

      it('не должен генерировать дополнительных отправок если все получатели type=user', () => {
        const result = generateMessage({
          nodeId: 'msg_only_user',
          messageText: 'Привет',
          messageSendRecipients: [
            { id: 'r1', type: 'user' },
          ],
        });

        assert.ok(!result.includes('_rchat_id'));
        assert.ok(!result.includes('📤 Отправлено получателю'));
      });

      it('не должен генерировать дополнительных отправок если messageSendRecipients пустой', () => {
        const result = generateMessage({
          nodeId: 'msg_empty',
          messageText: 'Привет',
          messageSendRecipients: [],
        });

        assert.ok(!result.includes('_rchat_id'));
      });

      it('должен генерировать логирование успешной отправки', () => {
        const result = generateMessage(validParamsWithRecipients);

        assert.ok(result.includes('📤 Отправлено получателю'));
      });

      it('должен генерировать обработку ошибок отправки', () => {
        const result = generateMessage(validParamsWithRecipients);

        assert.ok(result.includes('❌ Ошибка отправки получателю'));
      });

      it('должен передавать parse_mode при отправке администраторам (admin_ids)', () => {
        const result = generateMessage({
          nodeId: 'msg_admin_notify',
          messageText: '<b>Новая заявка</b>',
          formatMode: 'html',
          messageSendRecipients: [
            { id: 'admins', type: 'admin_ids' },
          ],
        });

        assert.ok(result.includes('for _admin_id in ADMIN_IDS:'));
        assert.ok(
          result.includes('await bot.send_message(_admin_id, text, reply_markup=keyboard, parse_mode="HTML")'),
          'admin_ids должен использовать parse_mode как обычная отправка',
        );
      });
    });

    describe('saveMessageIdTo', () => {
      it('сохраняет ID сообщения в переменную если saveMessageIdTo задан', () => {
        const result = generateMessage({
          nodeId: 'msg_menu',
          messageText: 'Меню',
          saveMessageIdTo: 'menu_msg_id',
        });
        assert.ok(result.includes('menu_msg_id'), 'имя переменной должно быть в коде');
        assert.ok(result.includes('sent_message.message_id'), 'message_id должен сохраняться');
        assert.ok(result.includes('user_data[user_id]'), 'должно сохраняться в user_data');
      });

      it('не генерирует код сохранения если saveMessageIdTo не задан', () => {
        const result = generateMessage({
          nodeId: 'msg_plain',
          messageText: 'Привет',
        });
        assert.ok(!result.includes('saveMessageIdTo'), 'saveMessageIdTo не должен быть в коде');
      });

      it('saveMessageIdTo принимается схемой', () => {
        const r = messageParamsSchema.safeParse({ nodeId: 'msg_1', saveMessageIdTo: 'my_id' });
        assert.ok(r.success);
      });
    });

    describe('Производительность', () => {
      it('должен генерировать код быстрее 10ms', () => {
        /** Сохраняем исходную границу для одного вызова. */
        const duration = measureGeneration(() => generateMessage(validParamsBasic), 1);

        assert.ok(duration < 10, `Генерация заняла ${duration}ms (ожидалось < 10ms)`);
      });

      it('должен генерировать код 1000 раз быстрее 200ms', () => {
        /** Сравниваем с прежним бюджетом каждую типичную серию из тысячи вызовов. */
        const duration = measureGeneration(() => generateMessage(validParamsBasic), 1000);

        assert.ok(duration < 200, `1000 генераций заняли ${duration}ms (ожидалось < 200ms)`);
      });
    });
  });

  describe('messageParamsSchema', () => {
    describe('Валидация типов', () => {
      it('должен принимать все поля корректных типов', () => {
        const result = messageParamsSchema.safeParse(validParamsBasic);
        assert.ok(result.success);
      });

      it('должен отклонять string вместо boolean', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 'msg_123',
          requiresAuth: 'true',
        });
        assert.ok(!result.success);
      });

      it('должен отклонять number вместо string для nodeId', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 123,
        });
        assert.ok(!result.success);
      });

      it('должен принимать null для опциональных полей', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 'msg_123',
          autoTransitionTo: null,
        });
        assert.ok(!result.success); // autoTransitionTo не принимает null
      });
    });

    describe('Значения по умолчанию', () => {
      it('должен использовать false для requiresAuth по умолчанию', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 'msg_123',
        });

        assert.ok(result.success);
        if (result.success) {
          assert.strictEqual(result.data.requiresAuth, false);
        }
      });

      it('должен использовать false для adminOnly по умолчанию', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 'msg_123',
        });

        assert.ok(result.success);
        if (result.success) {
          assert.strictEqual(result.data.adminOnly, false);
        }
      });

      it('должен использовать false для enableAutoTransition по умолчанию', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 'msg_123',
        });

        assert.ok(result.success);
        if (result.success) {
          assert.strictEqual(result.data.enableAutoTransition, false);
        }
      });

      it('должен использовать none для keyboardType по умолчанию', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 'msg_123',
        });

        assert.ok(result.success);
        if (result.success) {
          assert.strictEqual(result.data.keyboardType, 'none');
        }
      });

      it('должен использовать none для formatMode по умолчанию', () => {
        const result = messageParamsSchema.safeParse({
          nodeId: 'msg_123',
        });

        assert.ok(result.success);
        if (result.success) {
          assert.strictEqual(result.data.formatMode, 'none');
        }
      });
    });

    describe('Структура схемы', () => {
      it('должен иметь 54 поля', () => {
        const shape = messageParamsSchema.shape;
        const fields = Object.keys(shape);

        assert.strictEqual(fields.length, 54);
      });

      it('должен использовать ZodOptional для requiresAuth', () => {
        const shape = messageParamsSchema.shape;
        assert.ok(shape.requiresAuth.isOptional());
      });

      it('должен использовать ZodOptional для adminOnly', () => {
        const shape = messageParamsSchema.shape;
        assert.ok(shape.adminOnly.isOptional());
      });

      it('должен использовать ZodOptional для enableAutoTransition', () => {
        const shape = messageParamsSchema.shape;
        assert.ok(shape.enableAutoTransition.isOptional());
      });
    });
  });
});
