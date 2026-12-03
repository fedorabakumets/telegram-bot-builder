/** @fileoverview Проверка внешней документации операции при импорте, чтении старых коллекций и переносе. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { safeOperationDocumentationUrl } from './operation-documentation';
import { resolveOperationTemplate } from './operation-template';
import { parseOpenApi } from './parser';
import { sanitizeDocument } from './parser-sanitize';

/**
 * Готовит однофайловое описание с разной документацией на уровне операции, корня и тега.
 * @param externalDocs - Настройки документации одной операции.
 * @returns Документ в форме существующих строк коллекций PostgreSQL.
 */
function document(externalDocs: unknown) {
  const general = { url: 'https://manual.test/general', description: 'Общее описание' };
  return {
    openapi: '3.1.0', info: { title: 'Склад', version: '1' }, servers: [{ url: 'https://api.test/v1' }],
    externalDocs: general, tags: [{ name: 'Товары', externalDocs: general }],
    paths: { '/items': { $ref: '#/components/pathItems/items' } },
    components: { pathItems: { items: { get: { externalDocs }, post: { tags: ['Товары'] } } },
      securitySchemes: { warehouse: { type: 'apiKey', in: 'query', name: 'warehouse-pass' } } },
  };
}

test('Операция получает свой URL и исходный текст из локального Path Item, включая старые коллекции', () => {
  const description = '  Подробнее о товаре.\n<em>Поле</em> может отсутствовать.  ';
  const source = document({ url: '  HTTP://LOCALHOST:8080/api/../manual?lang=ru#items  ', description });
  const parsed = parseOpenApi(JSON.stringify(source));
  const exported = sanitizeDocument(source, new Set());
  for (const data of [source, parsed.document, parseOpenApi(JSON.stringify(exported)).document]) {
    const get = resolveOperationTemplate(data, '/items', 'GET');
    assert.equal(get?.documentationUrl, 'http://localhost:8080/manual?lang=ru#items');
    assert.equal(get?.documentationDescription, description);
    const post = resolveOperationTemplate(data, '/items', 'POST');
    assert.equal(post?.documentationUrl, undefined);
    assert.equal(post?.documentationDescription, undefined);
  }
});

test('Относительный адрес из файла не присоединяется к серверу API, небезопасные ссылки не переносятся', () => {
  for (const url of [null, '/help', '#method', '//manual.test/guide', 'javascript:alert(1)', 'data:text/plain,document',
    'file:///manual', 'https://user:pass@manual.test', 'https://@manual.test', 'https:////manual.test', 'https://m.test/\\other',
    'https://m.test/%0D%0A', 'https://m.test/%xx', 'https://m.test/manual?access_token=SAMPLE',
    'https://m.test/#/manual?signature=SAMPLE', 'https://m.test/bot123456:example_documentation_token/manual',
    'https://m.test/help?warehouse-pass=SAMPLE']) {
    const source = document({ url, description: 'описание исключённой ссылки' });
    const old = resolveOperationTemplate(source, '/items', 'GET');
    assert.equal(old?.documentationUrl, undefined);
    assert.equal(old?.documentationDescription, undefined);
    const stored = JSON.stringify(parseOpenApi(JSON.stringify(source)).document);
    assert.ok(!stored.includes('описание исключённой ссылки'));
    assert.ok(!stored.includes('SAMPLE'));
    assert.ok(!JSON.stringify(sanitizeDocument(source, new Set())).includes('описание исключённой ссылки'));
  }
});

test('Допускаются абсолютные адреса обычных, локальных и IPv6-серверов, отсутствие описания и якоря', () => {
  for (const url of ['https://core.telegram.org/bots/api#sendmessage', 'http://192.168.1.20/docs',
    'http://[::1]:8090/help#/%D1%82%D0%B5%D1%81%D1%82', 'https://example.test/guide?section=authentication']) {
    assert.equal(safeOperationDocumentationUrl(url), url);
    const entry = resolveOperationTemplate(document({ url }), '/items', 'GET');
    assert.equal(entry?.documentationUrl, url);
    assert.equal(entry?.documentationDescription, undefined);
  }
});
