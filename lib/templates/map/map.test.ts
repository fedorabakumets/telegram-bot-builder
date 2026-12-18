/**
 * @fileoverview Тесты для шаблона геолокации
 * @module templates/map/map.test
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { generateMap } from './map.renderer';
import {
  validParamsBasic,
  validParamsRequestLocation,
  validParamsWithChecks,
  validParamsWithAutoTransition,
  validParamsWithInlineKeyboard,
  invalidParamsWrongType,
  invalidParamsMissingField,
} from './map.fixture';
import { mapParamsSchema } from './map.schema';
import type { Button } from '../../bot-generator/types/button-types';

describe('map.py.jinja2 шаблон', () => {
  describe('generateMap()', () => {
    describe('Валидные данные', () => {
      it('должен генерировать базовый обработчик геолокации', () => {
        const result = generateMap(validParamsBasic);

        assert.ok(result.includes('handle_callback_map_1'));
        assert.ok(result.includes('callback.answer()'));
        assert.ok(result.includes('logging.info'));
      });

      it('должен генерировать отправку координат', () => {
        const result = generateMap(validParamsBasic);

        assert.ok(result.includes('answer_location'));
        assert.ok(result.includes('latitude=55.7558'));
        assert.ok(result.includes('longitude=37.6176'));
      });

      it('должен генерировать запрос геолокации у пользователя', () => {
        const result = generateMap(validParamsRequestLocation);

        assert.ok(result.includes('Запрос геолокации у пользователя'));
        assert.ok(!result.includes('answer_location'));
      });

      it('должен генерировать обработчик с проверкой приватности', () => {
        const result = generateMap(validParamsWithChecks);

        assert.ok(result.includes('is_private_chat'));
        assert.ok(result.includes('❌ Эта команда доступна только в приватных чатах'));
      });

      it('должен генерировать обработчик с проверкой администратора', () => {
        const result = generateMap(validParamsWithChecks);

        assert.ok(result.includes('is_admin'));
        assert.ok(result.includes('❌ У вас нет прав для выполнения этой команды'));
      });

      /** Проверка авторизации подсказывает пользователю запустить бота командой /start. */
      it('должен генерировать обработчик с проверкой авторизации', () => {
        const result = generateMap(validParamsWithChecks);

        assert.ok(result.includes('check_auth'));
        assert.ok(result.includes('❌ Сначала запустите бота: /start'));
      });

      it('должен генерировать HTML форматирование', () => {
        const result = generateMap(validParamsWithChecks);

        assert.ok(result.includes('parse_mode="HTML"'));
      });

      it('должен генерировать автопереход', () => {
        const result = generateMap(validParamsWithAutoTransition);

        assert.ok(result.includes('⚡ АВТОПЕРЕХОД'));
        assert.ok(result.includes('main_menu'));
        assert.ok(result.includes('FakeCallbackQuery'));
      });

      /** Адрес кнопки проходит через общую подстановку переменных. */
      it('должен генерировать URL кнопки', () => {
        const result = generateMap(validParamsWithInlineKeyboard);

        assert.ok(result.includes('url=replace_variables_in_text("https://yandex.ru/maps",'));
      });

      /** Ручной ряд должен передаваться общему шаблону вместе с расположением его кнопок. */
      it('делит ручной inline ряд геолокации на 8 и 4 кнопки', () => {
        const buttons = Array.from({ length: 12 }, (_, index): Button => ({
          id: 'key_' + index, text: String(index), action: 'goto', target: 'next',
          buttonType: 'normal', skipDataCollection: false, hideAfterClick: false,
        }));
        const result = generateMap({
          ...validParamsWithInlineKeyboard, buttons,
          keyboardLayout: { autoLayout: false, columns: 2, rows: [{ buttonIds: buttons.map(button => button.id) }] },
        });
        assert.match(result, /builder\.adjust\(8, 4\)/);
        assert.ok(!result.includes("builder.max_width = 12"));
      });

      /** Reply геолокации сохраняет подтверждённый ряд из двенадцати кнопок. */
      it('сохраняет ручной Reply ряд из двенадцати кнопок', () => {
        const buttons = Array.from({ length: 12 }, (_, index): Button => ({
          id: 'reply_' + index, text: String(index), action: 'goto', target: 'next',
          buttonType: 'normal', skipDataCollection: false, hideAfterClick: false,
        }));
        const result = generateMap({
          ...validParamsWithInlineKeyboard, keyboardType: 'reply', buttons,
          keyboardLayout: { autoLayout: false, columns: 12, rows: [{ buttonIds: buttons.map(button => button.id) }] },
        });
        assert.match(result, /builder\.max_width = 12\s+builder\.adjust\(12\)/);
      });

      it('должен генерировать замену переменных', () => {
        const result = generateMap(validParamsBasic);

        assert.ok(result.includes('init_all_user_vars'));
        assert.ok(result.includes('replace_variables_in_text'));
      });
    });

    describe('Проверки безопасности', () => {
      it('должен включать только isPrivateOnly проверку', () => {
        const result = generateMap({ ...validParamsBasic, isPrivateOnly: true });

        assert.ok(result.includes('is_private_chat'));
        assert.ok(!result.includes('is_admin'));
        assert.ok(!result.includes('check_auth'));
      });

      it('должен включать только adminOnly проверку', () => {
        const result = generateMap({ ...validParamsBasic, adminOnly: true });

        assert.ok(!result.includes('is_private_chat'));
        assert.ok(result.includes('is_admin'));
        assert.ok(!result.includes('check_auth'));
      });

      it('должен включать только requiresAuth проверку', () => {
        const result = generateMap({ ...validParamsBasic, requiresAuth: true });

        assert.ok(!result.includes('is_private_chat'));
        assert.ok(!result.includes('is_admin'));
        assert.ok(result.includes('check_auth'));
      });
    });

    describe('Автопереходы', () => {
      it('должен генерировать FakeCallbackQuery для автоперехода', () => {
        const result = generateMap(validParamsWithAutoTransition);

        assert.ok(result.includes('class FakeCallbackQuery:'));
        assert.ok(result.includes('fake_callback = FakeCallbackQuery'));
      });

      it('должен генерировать вызов handle_callback для автоперехода', () => {
        const result = generateMap(validParamsWithAutoTransition);

        assert.ok(result.includes('handle_callback_main_menu'));
      });
    });

    describe('Невалидные данные', () => {
      it('должен отклонять параметры с неправильным типом', () => {
        assert.throws(() => {
          // @ts-expect-error — намеренно передаём неправильный тип
          generateMap(invalidParamsWrongType);
        });
      });

      it('должен отклонять параметры с отсутствующим полем', () => {
        assert.throws(() => {
          // @ts-expect-error — намеренно передаём неполные параметры
          generateMap(invalidParamsMissingField);
        });
      });

      it('должен отклонять неправильный keyboardType', () => {
        const result = mapParamsSchema.safeParse({
          nodeId: 'test',
          keyboardType: 'invalid',
        });

        assert.ok(!result.success);
      });

      it('должен отклонять неправильный formatMode', () => {
        const result = mapParamsSchema.safeParse({
          nodeId: 'test',
          formatMode: 'invalid',
        });

        assert.ok(!result.success);
      });
    });

    describe('Валидация схемы', () => {
      it('должен принимать все поля корректных типов', () => {
        const result = mapParamsSchema.safeParse(validParamsBasic);
        assert.ok(result.success);
      });

      it('должен принимать undefined для всех опциональных полей', () => {
        const result = mapParamsSchema.safeParse({ nodeId: 'test' });

        assert.ok(result.success);
        if (result.success) {
          assert.strictEqual(result.data.messageText, undefined);
          assert.strictEqual(result.data.latitude, undefined);
          assert.strictEqual(result.data.longitude, undefined);
          assert.strictEqual(result.data.keyboardType, undefined);
          assert.strictEqual(result.data.formatMode, undefined);
        }
      });

      it('должен принимать все значения enum для keyboardType', () => {
        for (const type of ['inline', 'reply', 'none']) {
          const result = mapParamsSchema.safeParse({ nodeId: 'test', keyboardType: type });
          assert.ok(result.success, `Тип ${type} должен быть валидным`);
        }
      });

      it('должен принимать все значения enum для formatMode', () => {
        for (const mode of ['html', 'markdown', 'none']) {
          const result = mapParamsSchema.safeParse({ nodeId: 'test', formatMode: mode });
          assert.ok(result.success, `Режим ${mode} должен быть валидным`);
        }
      });
    });

    describe('Производительность', () => {
      it('должен генерировать код быстрее 10ms', () => {
        const start = Date.now();
        generateMap(validParamsBasic);
        const duration = Date.now() - start;

        assert.ok(duration < 10, `Генерация заняла ${duration}ms (ожидалось < 10ms)`);
      });

      it('должен генерировать код 1000 раз быстрее 500ms', () => {
        const start = Date.now();
        for (let i = 0; i < 1000; i++) {
          generateMap(validParamsBasic);
        }
        const duration = Date.now() - start;

        assert.ok(duration < 500, `1000 генераций заняли ${duration}ms (ожидалось < 500ms)`);
      });
    });
  });
});
