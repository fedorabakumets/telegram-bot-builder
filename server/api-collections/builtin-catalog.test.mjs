/** @fileoverview Проверка общей схемы Telegram и распознавания проектных копий. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { VISIBLE_FIELDS_EXTENSION } from '../../shared/api-collections/operation-fields.ts';
import { builtinMeta, getBuiltinDetail, getBuiltinDocument, matchesBuiltin } from './builtin-catalog.ts';

/**
 * Воспроизводит загрузку независимой копии схемы из JSONB.
 * @returns Документ с обычными словарями и обратным порядком корневых ключей.
 */
function projectDocument() {
  const document = getBuiltinDocument(builtinMeta.id);
  if (!document) throw new Error('Встроенная схема недоступна');
  return Object.fromEntries(Object.entries(structuredClone(document)).reverse());
}

describe('Встроенный каталог Telegram', () => {
  it('публикует только метаданные и индекс операций в карточке', () => {
    const detail = getBuiltinDetail(builtinMeta.id);
    assert.equal(detail.builtin, true);
    assert.equal(detail.title, 'Telegram Bot API');
    assert.equal(detail.operations.length, 194);
    assert.ok(!('document' in detail));
    assert.equal(getBuiltinDetail('project'), null);
    assert.equal(getBuiltinDocument('project'), null);
  });

  it('игнорирует порядок ключей и настройки операции, сохраняя исходный документ', () => {
    const candidate = projectDocument();
    const detail = getBuiltinDetail(builtinMeta.id);
    if (!detail) throw new Error('Карточка недоступна');
    const { path, method } = detail.operations[0];
    const paths = candidate.paths;
    const operation = paths[path][method.toLowerCase()];
    operation[VISIBLE_FIELDS_EXTENSION] = [{ in: 'query', name: 'chat_id' }];
    assert.equal(matchesBuiltin(candidate), true);
    assert.ok(VISIBLE_FIELDS_EXTENSION in operation);
    operation.description = 'Пользовательская инструкция';
    assert.equal(matchesBuiltin(candidate), false);
  });

  it('распознаёт старый пример BotFather и отличает пользовательское описание', () => {
    const candidate = projectDocument();
    const token = candidate.components.securitySchemes.botToken;
    token.description = token.description.replace('@BotFather.', '@BotFather (e.g. 1:example…).');
    assert.equal(matchesBuiltin(candidate), true);
    token.description = 'Авторизация через собственный шлюз';
    assert.equal(matchesBuiltin(candidate), false);
  });

  it('отличает схемы с другим сервером, порядком тегов или дополнительным полем', () => {
    const candidate = projectDocument();
    assert.equal(matchesBuiltin({ ...candidate, servers: [] }), false);
    assert.equal(matchesBuiltin({ ...candidate, tags: [...candidate.tags].reverse() }), false);
    assert.equal(matchesBuiltin({ ...candidate, [VISIBLE_FIELDS_EXTENSION]: 'свойство' }), false);
  });
});
