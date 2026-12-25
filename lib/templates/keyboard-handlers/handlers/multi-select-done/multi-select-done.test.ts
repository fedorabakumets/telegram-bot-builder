/**
 * @fileoverview Тесты для шаблона multi-select done обработчика
 * @module templates/handlers/multi-select-done/multi-select-done.test
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { generateTransition } from './transition.fixture';
import { generateMultiSelectDone } from './multi-select-done.renderer';
import {
  validParamsBasic,
  validParamsWithMultiSelectTarget,
  validParamsReplyKeyboard,
  validParamsNoTarget,
  validParamsMultipleNodes,
  validParamsEmpty,
  invalidParamsMissingNodes,
  invalidParamsWrongType,
} from './multi-select-done.fixture';
import { multiSelectDoneParamsSchema } from './multi-select-done.schema';

describe('multi-select-done.py.jinja2 шаблон', () => {
  /** Клавиатуру строит вызываемый обработчик назначения, проверяем обе части перехода. */
  const inline = generateTransition(validParamsWithMultiSelectTarget);
  const reply = generateTransition(validParamsReplyKeyboard);
  describe('generateMultiSelectDone()', () => {
    describe('Валидные данные', () => {
      it('должен генерировать обработчик для базового multi-select done', () => {
        const result = generateMultiSelectDone(validParamsBasic);

        assert.ok(result.includes('# Обработчик для кнопок завершения множественного выбора'));
        assert.ok(result.includes('@dp.callback_query'));
        assert.ok(result.includes('handle_multi_select_done'));
      });

      it('должен генерировать обработчик с целевым узлом множественного выбора', () => {
        const result = inline.target;

        assert.ok(result.includes('InlineKeyboardBuilder()'));
        assert.ok(result.includes('saved_selections'));
      });

      it('должен генерировать обработчик с reply клавиатурой', () => {
        const result = reply.target;

        assert.ok(result.includes('ReplyKeyboardBuilder()'));
        assert.ok(result.includes('resize_keyboard='));
        assert.ok(result.includes('one_time_keyboard='));
      });

      it('должен генерировать обработчик без целевого узла', () => {
        const result = generateMultiSelectDone(validParamsNoTarget);

        assert.ok(result.includes('Целевой узел не найден'));
        assert.ok(result.includes('Переход завершен'));
      });

      it('должен генерировать обработчик для нескольких узлов', () => {
        const result = generateMultiSelectDone(validParamsMultipleNodes);

        assert.ok(result.includes('node_1'));
        assert.ok(result.includes('node_2'));
        assert.ok(result.includes('var_1'));
        assert.ok(result.includes('var_2'));
      });

      it('должен генерировать пустой вывод для пустого массива узлов', () => {
        const result = generateMultiSelectDone(validParamsEmpty);

        assert.strictEqual(result.trim(), '');
      });
    });

    describe('Сохранение в БД', () => {
      it('должен генерировать код сохранения выбранных опций', () => {
        const result = generateMultiSelectDone(validParamsBasic);

        assert.ok(result.includes('update_user_data_in_db'));
        assert.ok(result.includes('selected_options'));
        assert.ok(result.includes('selected_text'));
      });

      it('должен генерировать логирование сохранения', () => {
        const result = generateMultiSelectDone(validParamsBasic);

        assert.ok(result.includes('💾 Сохранили в БД'));
        assert.ok(result.includes('⚠️ Нет выбранных опций'));
      });
    });

    describe('Переход к следующему узлу', () => {
      it('должен генерировать код перехода к целевому узлу', () => {
        const result = generateMultiSelectDone(validParamsBasic);

        assert.ok(result.includes('Переход к следующему узлу'));
        assert.ok(result.includes('next_node'));
      });

      it('должен генерировать инициализацию multi-select состояния', () => {
        const result = inline.target;

        assert.ok(result.includes('multi_select_node'));
        assert.ok(result.includes('multi_select_type'));
        assert.ok(result.includes('multi_select_variable'));
      });

      it('должен генерировать восстановление из БД', () => {
        const result = inline.target;

        const init = inline.code.split('async def init_all_user_vars(')[1].split('\nasync def ')[0];
        assert.ok(init.includes('SELECT * FROM bot_users WHERE user_id = $1 AND project_id = $2 AND token_id = $3'));
        assert.ok(init.includes('_json.loads(raw_user_data)'));
        assert.ok(result.includes('all_user_vars = await init_all_user_vars(user_id)'));
        assert.ok(result.includes('_ms_raw = all_user_vars.get("user_choices")'));
        assert.ok(result.includes('saved_selections'));
      });
    });

    describe('Генерация клавиатуры', () => {
      it('должен генерировать inline клавиатуру с галочками', () => {
        const result = inline.target;

        assert.ok(result.includes('InlineKeyboardBuilder()'));
        assert.ok(result.includes('"✅ " if _btn_text in user_data[user_id]'));
        assert.ok(result.includes('callback_data='));
      });

      it('должен генерировать reply клавиатуру с галочками', () => {
        const result = reply.target;

        assert.ok(result.includes('ReplyKeyboardBuilder()'));
        assert.ok(result.includes('"✅ " if _btn_text in user_data[user_id]'));
      });

      it('должен генерировать кнопку "Готово"', () => {
        const result = inline.target;

        assert.ok(result.includes('Готово'));
        assert.ok(result.includes('done_'));
      });

      it('должен генерировать adjust() для раскладки', () => {
        const result = inline.target;

        assert.ok(result.includes('builder.adjust('));
      });
    });

    describe('Невалидные данные', () => {
      it('должен отклонять параметры с отсутствующим multiSelectNodes', () => {
        assert.throws(() => {
          // @ts-expect-error — намеренно передаём неполные параметры
          generateMultiSelectDone(invalidParamsMissingNodes);
        });
      });

      it('должен отклонять параметры с неправильным типом', () => {
        assert.throws(() => {
          // @ts-expect-error — намеренно передаём неправильный тип
          generateMultiSelectDone(invalidParamsWrongType);
        });
      });
    });

    describe('Валидация схемы', () => {
      it('должен принимать все поля корректных типов', () => {
        const result = multiSelectDoneParamsSchema.safeParse(validParamsBasic);
        assert.ok(result.success);
      });

      it('должен использовать indentLevel по умолчанию', () => {
        const result = multiSelectDoneParamsSchema.safeParse({
          multiSelectNodes: [],
          allNodes: [],
          allNodeIds: [],
        });

        assert.ok(result.success);
        if (result.success) {
          assert.strictEqual(result.data.indentLevel, '');
        }
      });

      it('должен принимать targetNode как опциональное поле', () => {
        const result = multiSelectDoneParamsSchema.safeParse({
          multiSelectNodes: [
            {
              id: 'node_1',
              variableName: 'var_1',
            },
          ],
          allNodes: [],
          allNodeIds: ['node_1'],
        });

        assert.ok(result.success);
      });
    });

    describe('Производительность', () => {
      it('должен генерировать код быстрее 5ms', () => {
        const start = process.hrtime.bigint();
        generateMultiSelectDone(validParamsBasic);
        const duration = Number(process.hrtime.bigint() - start) / 1e6;

        assert.ok(duration < 5, `Генерация заняла ${duration.toFixed(2)}ms (ожидалось < 5ms)`);
      });

      it('должен генерировать код 50 раз быстрее 100ms', () => {
        const start = process.hrtime.bigint();
        for (let i = 0; i < 50; i++) {
          generateMultiSelectDone(validParamsBasic);
        }
        const duration = Number(process.hrtime.bigint() - start) / 1e6;

        assert.ok(duration < 100, `50 генераций заняли ${duration.toFixed(2)}ms (ожидалось < 100ms)`);
      });
    });
  });

  describe('multiSelectDoneParamsSchema', () => {
    describe('Структура схемы', () => {
      it('должен иметь 4 поля', () => {
        const shape = multiSelectDoneParamsSchema.shape;
        const fields = Object.keys(shape);

        assert.strictEqual(fields.length, 4);
      });

      it('должен использовать ZodOptional для indentLevel', () => {
        const shape = multiSelectDoneParamsSchema.shape;
        assert.ok(shape.indentLevel.isOptional());
      });
    });
  });
});
