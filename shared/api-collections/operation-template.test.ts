/** @fileoverview Проверка выбора одной операции для HTTP-ноды, локальных ссылок и защиты метаданных. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseOpenApi } from './parser';
import { resolveOperationTemplate } from './operation-template';
import { CollectionImportError, MAX_SPEC_BYTES } from './types';

/**
 * Создаёт документ таким же путём, что и при загрузке через HTTP.
 * @param fields - Переопределения OpenAPI.
 * @returns Очищенное сохраняемое описание.
 */
function document(fields: Record<string, unknown>) {
  return parseOpenApi(JSON.stringify({ openapi: '3.1.1', info: { title: 'Пример', version: '1' }, ...fields })).document;
}

test('Операция, путь и корень переопределяют список серверов целиком', () => {
  const doc = document({ servers: [{url:'/общий'}], paths: {
    '/one': { $ref: '#/components/pathItems/A~1B' }, '/two': { get: {} },
  }, components: { pathItems: {'A/B': { servers: [{url:'/путь'}], get: {}, put: {servers:[]},
    post: {servers:[{url:'https://example.test/bot{token}'}, {url:'/резерв'}]},
  }}} });
  assert.deepEqual(resolveOperationTemplate(doc, '/one', 'post')?.servers, ['https://example.test/bot{token}', '/резерв']);
  assert.deepEqual(resolveOperationTemplate(doc, '/one', 'GET')?.servers, ['/путь']);
  assert.deepEqual(resolveOperationTemplate(doc, '/one', 'PUT')?.servers, []);
  assert.deepEqual(resolveOperationTemplate(doc, '/two', 'get')?.servers, ['/общий']);
  for (const [path, method] of [['/missing', 'GET'], ['/one', 'parameters'], ['/one', 'delete'], ['constructor', 'GET']]) {
    assert.equal(resolveOperationTemplate(doc, path, method), null);
  }
});

test('Наследование параметров по имени и расположению, безопасные типы и описания', () => {
  const p = { in: 'path', name:'id', schema:{type:'string'} };
  const doc = document({ paths:{ '/data/{id}': { parameters:[p, {...p, in:'query'}], post:{
    operationId:'update', summary:'Сохранить', parameters:[
      { $ref:'#/components/parameters/Id' },
      { name:'entries', in:'query', schema:{ type:'string', 'x-telegram-type':'Array of Item' } },
      { name:'cookie', in:'cookie', content:{ 'application/json':{ schema:{ type:'object' } } } },
      { name:'Authorization', in:'header', example:'СКРЫТО', schema:{type:'string', enum:['СКРЫТО']} },
    ],
  } } }, components:{parameters:{ Id:{ ...p, description:'Код', schema:{type:['integer','null'],default:321} } }} });
  const op = resolveOperationTemplate(doc, '/data/{id}', 'POST');
  assert.deepEqual(op, { path:'/data/{id}', method:'POST', summary:'Сохранить',operationId:'update',servers:[],parameters:[
    {name:'id',in:'path',required:true,type:'integer',description:'Код'}, {name:'id',in:'query',required:false,type:'string'},
    {name:'entries',in:'query',required:false,type:'array'}, {name:'cookie',in:'cookie',required:false,type:'object'},
    {name:'Authorization',in:'header',required:false,type:'string',sensitive:true},
  ] });
});

test('Тело со ссылками, размеченным MIME и рекурсивным allOf возвращает только входные поля выбранного формата', () => {
  const doc = document({ paths:{'/orders':{post:{requestBody:{$ref:'#/components/requestBodies/Save'}}}}, components:{
    requestBodies:{Save:{ required:true, content:{
      'text/plain':{schema:{type:'string'}}, 'application/vnd.order+json; charset=UTF-8':{schema:{$ref:'#/components/schemas/Order'}},
    }}},
    schemas:{
      Order:{ allOf:[{$ref:'#/components/schemas/Order'},{$ref:'#/components/schemas/Base'}, {properties:{
        child:{$ref:'#/components/schemas/Base'},status:{ type:'string',enum:['СКРЫТО'],default:'СКРЫТО' },
      },required:['child']}] },
      Base:{ type:'object', properties:{id:{type:'integer',readOnly:true}, active:{ type:'boolean',description:'Активен' }},required:['id','active'] },
    },
  } });
  const {requestBody} = resolveOperationTemplate(doc,'/orders','POST')!;
  assert.deepEqual(requestBody,{required:true,mediaTypes:['text/plain','application/vnd.order+json; charset=UTF-8'],mediaType:'application/vnd.order+json; charset=UTF-8',fields:[
    {name:'active',type:'boolean',required:true,description:'Активен'}, {name:'child',type:'object',required:true}, {name:'status',type:'string',required:false},
  ]});
});

test('Адрес в карточке не содержит буквальных токенов, параметров строки запроса или выражения вместо имени', () => {
  for (const path of ['/bot123456%3AABCDEFabcdef1234567890/update','/charge?key=СКРЫТО','/charge#x','//a.test/x','/x/%0A','/d/{name()}','/\\host']) {
    assert.throws(() => document({paths:{[path]:{get:{}}}}), (error: unknown) =>
      error instanceof CollectionImportError && error.status === 422 && error.pointer === '/paths');
  }
});

test('Общие пояснения не размножаются сверх лимита документа при создании шаблона', () => {
  const ref = {$ref:'#/components/schemas/Long'};
  const description = 'а'.repeat(20_000);
  const doc = document({paths:{'/many':{get:{ parameters:Array.from({length:200}, (_,i)=>({name:'p'+i, in:'query',schema:ref})) }}},
    components:{schemas:{Long:{type:'string',description}}} });
  const op = resolveOperationTemplate(doc,'/many','GET')!;
  assert.equal(op.parameters.length,200);
  assert.equal(op.parameters[0].description,description);
  assert.ok(op.parameters.filter(p=>p.description).length * Buffer.byteLength(description) <= MAX_SPEC_BYTES);
});

test('Подписи из локальной схемы и признаки секретности сохраняют точные имена и расположение полей', () => {
  const anonymous = { type: 'string' };
  const privateField = { $ref: '#/components/schemas/Private' };
  const parameters = [
    { in: 'query', name: 'ConnectorID', schema: { $ref: '#/components/schemas/Connector' } },
    { in: 'header', name: 'x-door', schema: anonymous },
    { in: 'query', name: 'x-door', schema: anonymous },
    { in: 'query', name: 'EntryCode', schema: anonymous },
    { in: 'query', name: 'entrycode', schema: anonymous },
    { in: 'query', name: 'Pin', schema: privateField },
    { in: 'query', name: 'FreeText', schema: { type: 'string', title: 'д'.repeat(100) } },
  ];
  const doc = document({ paths: { '/main': { get: { parameters, requestBody: {
    content: { 'application/json': { schema: { type: 'object', properties: {
      note: privateField, extra: { type: 'string', writeOnly: true },
    } } } },
  } } } }, components: {
    securitySchemes: {
      GenericHeader: { type: 'apiKey', in: 'header', name: 'X-Door' },
      LinkedQuery: { $ref: '#/components/securitySchemes/QueryAccess' },
      QueryAccess: { type: 'apiKey', in: 'query', name: 'EntryCode' },
    },
    schemas: {
      Connector: { type: 'integer', title: ' Коннектор ' },
      Private: { type: 'string', title: ' Код\nдоступа ', format: 'password', example: 'СКРЫТО' },
    },
  } });
  const result = resolveOperationTemplate(doc, '/main', 'GET')!;
  assert.deepEqual(result.parameters.map(p => [p.name, p.title, p.sensitive]), [
    ['ConnectorID', 'Коннектор', undefined], ['x-door', undefined, true], ['x-door', undefined, undefined],
    ['EntryCode', undefined, true], ['entrycode', undefined, undefined], ['Pin', 'Код доступа', true],
    ['FreeText', 'д'.repeat(79) + '…', undefined],
  ]);
  assert.deepEqual(result.requestBody?.fields.map(p => [p.name, p.sensitive]), [['note', true], ['extra', true]]);
  assert.ok(!JSON.stringify(result).includes('СКРЫТО'));
});
