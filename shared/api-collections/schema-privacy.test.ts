/** @fileoverview Проверка изоляции секретов в предикатах при импорте, чтении прежней схемы и экспорте. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseOpenApi } from './parser';
import { sanitizeDocument } from './parser-sanitize';
import { resolveOperationTemplate } from './operation-template';

/**
 * Готовит две независимые формы с одноимённым параметром и общим типом строки.
 * @param marker - Описание, устанавливающее чувствительность поля в закрытой форме.
 * @returns Исходный документ, как он мог храниться в прежней версии.
 */
function specification(marker: object) {
  const text = { $ref: '#/components/schemas/Text' };
  const form = (schema: object) => ({ post: { requestBody: { content: { 'application/json': { schema } } } } });
  return {
    openapi: '3.1.1', info: { title: 'Заказы', version: '1' },
    paths: {
      '/private': form({ properties: { access: text }, allOf: [marker, {
        if: { $ref: '#/components/schemas/PrivateMatch' }, then: { required: ['note'] },
      }] }),
      '/public': form({ properties: { access: text },
        if: { properties: { access: { const: 'курьер' } } }, then: { required: ['address'] } }),
    },
    components: { schemas: {
      Text: { type: 'string' },
      Secret: { type: 'string', writeOnly: true },
      PrivateMatch: { properties: { access: { $ref: '#/components/schemas/PrivateValue' } } },
      PrivateValue: { enum: ['СЕКРЕТНОЕ_ЗНАЧЕНИЕ'] },
    } },
  };
}

test('Прямая пометка, allOf и отдельная ветвь защищают условие прежней и новой коллекции', () => {
  for (const marker of [
    { properties: { access: { format: 'password' } } },
    { properties: { access: { allOf: [{ type: 'string' }, { $ref: '#/components/schemas/Secret' }] } } },
    { if: { properties: { mode: { const: 'manual' } } }, then: { properties: { access: { format: 'password' } } } },
    { oneOf: [{ properties: { access: { $ref: '#/components/schemas/Secret' } } }, {}] },
  ]) {
    const raw = specification(marker);
    const cleaned = parseOpenApi(JSON.stringify(raw)).document;
    const exported = sanitizeDocument(raw, new Set());
    assert.deepEqual(cleaned, exported);
    assert.ok(!JSON.stringify(cleaned).includes('СЕКРЕТНОЕ_ЗНАЧЕНИЕ'));
    for (const document of [raw, cleaned, parseOpenApi(JSON.stringify(exported)).document]) {
      const privateBody = resolveOperationTemplate(document, '/private', 'POST')!.requestBody!;
      assert.equal(privateBody.fields.find(p => p.name === 'access')?.sensitive, true);
      assert.equal(privateBody.requiredRules, undefined);
      assert.ok(!JSON.stringify(privateBody).includes('СЕКРЕТНОЕ_ЗНАЧЕНИЕ'));
      const publicBody = resolveOperationTemplate(document, '/public', 'POST')!.requestBody!;
      assert.equal(publicBody.fields.find(p => p.name === 'access')?.sensitive, undefined);
      assert.equal(publicBody.requiredRules?.[0].equals, 'курьер');
    }
  }
});

test('Секретный const удаляется из if.properties при непосредственной и составной схеме поля', () => {
  for (const field of [{ format: 'password' }, { allOf: [{ format: 'password' }] }]) {
    const raw = { openapi: '3.1.0', info: { title: 'Пример', version: '1' }, paths: { '/request': { post: {
      requestBody: { content: { 'application/json': { schema: {
        properties: { access: field }, if: { properties: { access: { const: 'СЕКРЕТНЫЙ_ЛИТЕРАЛ' } } }, then: { required: ['note'] },
      } } } },
    } } } };
    assert.ok(!JSON.stringify(parseOpenApi(JSON.stringify(raw))).includes('СЕКРЕТНЫЙ_ЛИТЕРАЛ'));
    assert.equal(resolveOperationTemplate(raw, '/request', 'POST')?.requestBody?.requiredRules, undefined);
  }
});
