/**
 * @fileoverview Панель свойств узла HTTP запроса — полная конфигурация
 * @module components/editor/properties/components/configuration/http-request-configuration
 */
import React from 'react';
import { Node } from '@shared/schema';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { HttpResponseSettings } from './http-response-settings';
import { HttpStatusBranchSettings } from './http-status-branch-settings';
import { HttpRequestRouting } from './http-request-routing';
import { HttpRequestTestSection } from './http-request-test-section';
import type { NodeWithSheet } from '../../utils/node-utils';
import { HttpRequestParameters } from './http-request-parameters';
import { HttpRequestUrlField } from './http-request-url-field';
import { HttpRequestPathFields } from './http-request-path-fields';
import { readHttpPathTokenOutput } from '@shared/http-path-token-output';
import type { Variable } from '../../../inline-rich/types';
import { useHttpRequestAddress } from './use-http-request-address';
import { HttpAuthEditor } from './http-auth-editor';
import { HttpVariableField } from '../common/http-variable-field';
import { HttpOutputVariableField } from '../common/http-output-variable-field';
import { HttpCurlImport } from './http-curl-import';
import { HTTP_REQUEST_METHODS } from '@shared/api-collections/types';
import { HttpOperationSource } from '@/components/editor/api-collections/http-operation-label';
import { HttpOperationDocumentation } from '@/components/editor/api-collections/http-operation-documentation';
import { useOperationGuide } from '@/components/editor/api-collections/use-operation-guide';
import { HttpBodyFieldGuide } from '@/components/editor/api-collections/http-body-field-guide';

/**
 * Обёртка секции с отступами
 * @param props - дочерние элементы
 * @returns JSX элемент
 */
function Section({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-3">{children}</div>;
}

/** Заголовок раздела настроек с необязательным действием справа. */
interface SectionHeaderProps {
  /** Название раздела. */
  title: string;
  /** Кнопка или выбор формата в одной строке с названием. */
  children?: React.ReactNode;
}

/**
 * Выравнивает название и действие по центру строки и задаёт общий отступ до полей.
 * @param props - Заголовок и элемент управления разделом.
 * @returns Строка заголовка в панели свойств.
 */
function SectionHeader({ title, children }: SectionHeaderProps) {
  return <div className="mb-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
    <h3 className="min-w-0 text-xs font-semibold leading-4 text-foreground">{title}</h3>
    {children && <div className="ml-auto flex min-w-0 max-w-full items-center">{children}</div>}
  </div>;
}

/** Пропсы чекбокса с подписью */
interface CheckOptionProps {
  /** Идентификатор */
  id: string;
  /** Подпись */
  label: string;
  /** Состояние */
  checked: boolean;
  /** Обработчик изменения */
  onCheckedChange: (v: boolean) => void;
}

/**
 * Чекбокс с подписью
 * @param props - свойства компонента
 * @returns JSX элемент
 */
function CheckOption({ id, label, checked, onCheckedChange }: CheckOptionProps) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(v) => onCheckedChange(!!v)}
        className="h-3.5 w-3.5"
      />
      <Label htmlFor={id} className="text-xs text-muted-foreground cursor-pointer">{label}</Label>
    </div>
  );
}

/** Пропсы компонента настройки HTTP запроса */
interface HttpRequestConfigurationProps {
  /** Актуальные ноды текущего листа и ноды остальных листов для поиска связанного условия. */
  allNodes?: readonly Node[];
  /** Возможные назначения выходов запроса с названиями листов. */
  transitionTargets?: Pick<NodeWithSheet, 'node' | 'sheetName'>[];
  /** Создаёт условие по коду ответа или открывает уже связанное с запросом. */
  onHttpStatusBranch?: (source: Node, statuses: readonly string[]) => void;
  /** Переменные редактора для подстановки в поля запроса. */
  textVariables?: Variable[];
  /** Проект, в котором редактор ищет описание коллекционной операции. */
  projectId?: number;
  /** Выбранный узел */
  selectedNode: Node;
  /** Функция обновления данных узла */
  onNodeUpdate: (nodeId: string, updates: Partial<Node['data']>) => void;
}

/**
 * Компонент настройки узла HTTP запроса
 * @param props - свойства компонента
 * @returns JSX элемент
 */
export function HttpRequestConfiguration({ projectId, selectedNode, onNodeUpdate, textVariables,
    allNodes = [], transitionTargets, onHttpStatusBranch }: HttpRequestConfigurationProps) {
  const data = selectedNode.data;
  /** Связывает пояснение о времени ожидания с числовым полем. */
  const waitHintId = React.useId();
  const { guide, unavailable } = useOperationGuide(projectId, data.httpCollectionOperation);
  /** Необязательные свойства дочерних секций получают отсутствие описания как undefined. */
  const optionalGuide = guide ?? undefined;
  const body = guide?.requestBody;
  const jsonBody = body && /(?:\/|\+)json$/i.test(body.mediaType?.split(';', 1)[0].trim() ?? '');
  const method = (data.httpRequestMethod as string) || 'GET';
  const showBody = method === 'POST' || method === 'PUT' || method === 'PATCH';

  /** Обновляет данные узла */
  const upd = (updates: Partial<Node['data']>) => onNodeUpdate(selectedNode.id, updates);
  const address = useHttpRequestAddress(data, upd, selectedNode.id);

  return (
    <div className="space-y-0 divide-y divide-border">
      {data.httpCollectionOperation && <Section>
        <SectionHeader title="Операция из коллекции" />
        <HttpOperationSource operation={data.httpCollectionOperation} />
        {unavailable && <p role="status" className="mt-1 text-xs text-muted-foreground">Описание операции недоступно. Поля можно заполнить вручную.</p>}
      </Section>}
      {data.httpCollectionOperation && guide && <HttpOperationDocumentation
        documentationUrl={guide.documentationUrl} documentationDescription={guide.documentationDescription} />}
      <Section>
        <SectionHeader title="Запрос">
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <Select
              value={method}
              onValueChange={(v) => upd({ httpRequestMethod: v as Node['data']['httpRequestMethod'] })}
            >
              <SelectTrigger aria-label="HTTP-метод" className="h-7 w-20 text-xs font-mono font-bold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HTTP_REQUEST_METHODS.map((m) => (
                  <SelectItem key={m} value={m} className="text-xs font-mono font-bold">{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <HttpCurlImport onImport={address.applyAddress} />
          </div>
        </SectionHeader>
        <HttpRequestUrlField key={selectedNode.id} value={address.url} onChange={address.editUrl} textVariables={textVariables}
          onEditStart={address.startEditing} onEditEnd={address.finishEditing} />
        {projectId && <HttpRequestTestSection key={`${projectId}:${selectedNode.id}`} projectId={projectId} node={selectedNode}
          guide={optionalGuide} displayUrl={address.url} />}
      </Section>

      <HttpRequestPathFields key={selectedNode.id} rows={address.pathParameters} parameters={guide?.parameters}
        tokenVariable={readHttpPathTokenOutput(data)?.name} onTokenVariableChange={address.setTokenVariable}
        serverPathParameters={guide?.serverPathParameters} textVariables={textVariables} onChange={address.editPath} />

      <Section>
        <SectionHeader title="Query параметры" />
        <HttpRequestParameters data={address.queryData} location="query" parameterHints={guide?.parameters}
          textVariables={textVariables} onUpdate={address.updateQuery} />
      </Section>

      <Section>
        <SectionHeader title="Аутентификация" />
        <HttpAuthEditor data={data} onUpdate={upd} textVariables={textVariables} />
      </Section>

      <Section>
        <SectionHeader title="Заголовки" />
        <HttpRequestParameters data={data} location="header" parameterHints={guide?.parameters} textVariables={textVariables} onUpdate={upd} />
      </Section>

      {showBody && (
        <Section>
          <SectionHeader title="Тело запроса">
            <Select
              value={(data.httpRequestBodyFormat as string) || 'json'}
              onValueChange={(v) => upd({ httpRequestBodyFormat: v as Node['data']['httpRequestBodyFormat'] })}
            >
              <SelectTrigger aria-label="Формат тела запроса" className="h-7 w-36 max-w-full text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="json" className="text-xs">JSON</SelectItem>
                <SelectItem value="form-urlencoded" className="text-xs">Form URL-encoded</SelectItem>
                <SelectItem value="raw" className="text-xs">Raw</SelectItem>
              </SelectContent>
            </Select>
          </SectionHeader>
          <HttpVariableField label="тела запроса" value={data.httpRequestBody ?? ''} variables={textVariables} append
            onChange={value => upd({ httpRequestBody: value })}>
          <Textarea aria-label="Тело запроса"
            placeholder={'{"key": "{variable}"}'}
            value={(data.httpRequestBody as string) || ''}
            onChange={(e) => upd({ httpRequestBody: e.target.value })}
            className="font-mono text-xs h-24 resize-none"
          />
          </HttpVariableField>
          {body && jsonBody && (data.httpRequestBodyFormat ?? 'json') === 'json' && <HttpBodyFieldGuide
            fields={body.fields} body={data.httpRequestBody ?? ''} rules={body.requiredRules} description={body.description} />}
        </Section>
      )}

      <Section>
        <HttpResponseSettings data={data} successResponse={guide?.successResponse} textVariables={textVariables} onUpdate={upd} />
      </Section>

      <Section>
        <SectionHeader title="Извлечение по пути (опционально)" />
        <div className="space-y-2">
          <div className="flex gap-2 items-center">
            <Label className="text-xs text-muted-foreground w-24 shrink-0">JSON путь</Label>
            <HttpVariableField label="JSON-пути" value={data.httpRequestResponseJsonPath ?? ''} variables={textVariables} append
              onChange={value => upd({ httpRequestResponseJsonPath: value })}>
            <Input aria-label="JSON путь"
              placeholder="exchange.{from_id}.to.{to_id}.xr"
              value={(data.httpRequestResponseJsonPath as string) || ''}
              onChange={(e) => upd({ httpRequestResponseJsonPath: e.target.value })}
              className="h-7 font-mono text-xs flex-1"
            />
            </HttpVariableField>
          </div>
          <div className="flex gap-2 items-center">
            <Label className="text-xs text-muted-foreground w-24 shrink-0">Сохранить в</Label>
            <HttpOutputVariableField label="извлечённого значения" variables={textVariables}
              onSelect={name => upd({ httpRequestResponseExtractTo: name })}>
            <Input aria-label="Сохранить извлечённое значение в"
              placeholder="extracted_value"
              value={(data.httpRequestResponseExtractTo as string) || ''}
              onChange={(e) => upd({ httpRequestResponseExtractTo: e.target.value })}
              className="h-7 font-mono text-xs flex-1"
            />
            </HttpOutputVariableField>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Извлекает значение из JSON-ответа по указанному пути. Поддерживает {'{переменные}'}.
          </p>
        </div>
      </Section>

      <HttpRequestRouting source={selectedNode} onChange={upd}
        targets={transitionTargets ?? allNodes.map(node => ({ node, sheetName: 'Текущий лист' }))} />
      <HttpStatusBranchSettings source={selectedNode} allNodes={allNodes} statuses={guide?.responseStatuses} textVariables={textVariables}
        loading={!!(projectId && data.httpCollectionOperation && !guide && !unavailable)}
        guideUnavailable={!!data.httpCollectionOperation && (unavailable || !projectId)}
        onVariableChange={value => upd({ httpRequestStatusVariable: value })} onHttpStatusBranch={onHttpStatusBranch} />

      <Section>
        <SectionHeader title="Сколько ждать ответ (секунды)" />
        <Input
          aria-label="Сколько ждать ответ (секунды)"
          aria-describedby={waitHintId}
          type="number"
          min={1}
          max={300}
          value={(data.httpRequestTimeout as number) ?? 30}
          onChange={(e) => upd({ httpRequestTimeout: parseInt(e.target.value) || 30 })}
          className="h-7 w-24 text-xs"
        />
        <p id={waitHintId} className="mt-1.5 text-xs text-muted-foreground">
          Если запрос не завершится за это время, нода перестанет ждать.
        </p>
      </Section>

      <Section>
        <SectionHeader title="Опции" />
        <div className="space-y-2">
          {/** Настройка HTTP-ошибок доступна только для пакетного запроса. */}
          {data.httpRequestBatchEnabled && <CheckOption
            id="ignoreErrors"
            label="Игнорировать HTTP ошибки (4xx, 5xx)"
            checked={!!(data.httpRequestIgnoreHttpErrors)}
            onCheckedChange={(v) => upd({ httpRequestIgnoreHttpErrors: v })}
          />}
          <CheckOption
            id="ignoreSsl"
            label="Игнорировать SSL сертификат"
            checked={!!(data.httpRequestIgnoreSsl)}
            onCheckedChange={(v) => upd({ httpRequestIgnoreSsl: v })}
          />
          <CheckOption
            id="followRedirects"
            label="Следовать редиректам"
            checked={data.httpRequestFollowRedirects !== false}
            onCheckedChange={(v) => upd({ httpRequestFollowRedirects: v })}
          />
        </div>
      </Section>

      <Section>
        <SectionHeader title="Пакетный режим (Batch)" />
        <CheckOption
          id="enableBatch"
          label="Параллельные запросы по массиву"
          checked={!!(data.httpRequestBatchEnabled)}
          onCheckedChange={(v) => upd({ httpRequestBatchEnabled: v })}
        />

        {data.httpRequestBatchEnabled && (
          <div className="mt-3 space-y-2">
            <div className="flex gap-2 items-center">
              <Label className="text-xs text-muted-foreground w-24 shrink-0">Источник</Label>
              <Input
                placeholder="table.exchangers"
                value={(data.httpRequestBatchSource as string) || ''}
                onChange={(e) => upd({ httpRequestBatchSource: e.target.value })}
                className="h-7 font-mono text-xs flex-1"
              />
            </div>
            <div className="flex gap-2 items-center">
              <Label className="text-xs text-muted-foreground w-24 shrink-0">Элемент</Label>
              <Input
                placeholder="item"
                value={(data.httpRequestBatchItemVar as string) || 'item'}
                onChange={(e) => upd({ httpRequestBatchItemVar: e.target.value })}
                className="h-7 font-mono text-xs flex-1"
              />
            </div>

            {/* Поля результата */}
            <div className="mt-3">
              <Label className="text-xs font-medium mb-1.5 block">Поля результата</Label>
              {((data.httpRequestBatchResultFields as any[]) || []).map((field: any, idx: number) => (
                <div key={idx} className="flex gap-1 items-center mb-1">
                  <Input
                    placeholder="key"
                    value={field.key || ''}
                    onChange={(e) => {
                      const fields = [...((data.httpRequestBatchResultFields as any[]) || [])];
                      fields[idx] = { ...fields[idx], key: e.target.value };
                      upd({ httpRequestBatchResultFields: fields } as any);
                    }}
                    className="h-6 font-mono text-xs w-20"
                  />
                  <span className="text-xs text-muted-foreground">=</span>
                  <Input
                    placeholder="{item.field} или __extracted__"
                    value={field.value || ''}
                    onChange={(e) => {
                      const fields = [...((data.httpRequestBatchResultFields as any[]) || [])];
                      fields[idx] = { ...fields[idx], value: e.target.value };
                      upd({ httpRequestBatchResultFields: fields } as any);
                    }}
                    className="h-6 font-mono text-xs flex-1"
                  />
                  <button
                    onClick={() => {
                      const fields = [...((data.httpRequestBatchResultFields as any[]) || [])];
                      fields.splice(idx, 1);
                      upd({ httpRequestBatchResultFields: fields } as any);
                    }}
                    className="text-xs text-red-400 hover:text-red-600 px-1"
                  >×</button>
                </div>
              ))}
              <button
                onClick={() => {
                  const fields = [...((data.httpRequestBatchResultFields as any[]) || []), { key: '', value: '' }];
                  upd({ httpRequestBatchResultFields: fields } as any);
                }}
                className="text-xs text-blue-500 hover:text-blue-700 mt-1"
              >+ Добавить поле</button>
            </div>

            <p className="text-[10px] text-muted-foreground mt-2">
              Для каждого элемента массива выполняется запрос параллельно. URL и JSON-путь поддерживают {'{item.field}'}. Значение <code className="bg-muted px-1 rounded">__extracted__</code> — результат извлечения по JSON Path.
            </p>
          </div>
        )}
      </Section>

      <Section>
        <SectionHeader title="Пагинация" />
        <CheckOption
          id="enablePagination"
          label="Включить пагинацию"
          checked={!!(data.httpRequestEnablePagination)}
          onCheckedChange={(v) => upd({ httpRequestEnablePagination: v })}
        />

        {data.httpRequestEnablePagination && (
          <div className="mt-3 space-y-3">
            {/* Режим пагинации */}
            <div className="flex gap-2 items-center">
              <Label className="text-xs text-muted-foreground w-24 shrink-0">Режим</Label>
              <Select
                value={(data.httpRequestPaginationMode as string) || 'interactive'}
                onValueChange={(v) => upd({ httpRequestPaginationMode: v as any })}
              >
                <SelectTrigger className="h-7 text-xs flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="interactive" className="text-xs">Интерактивный (кнопки)</SelectItem>
                  <SelectItem value="fetch_all" className="text-xs">Собрать все страницы</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Поле с total */}
            <div className="flex gap-2 items-center">
              <Label className="text-xs text-muted-foreground w-24 shrink-0">Поле total</Label>
              <Input
                placeholder="count"
                value={(data.httpRequestPaginationTotalField as string) || ''}
                onChange={(e) => upd({ httpRequestPaginationTotalField: e.target.value })}
                className="h-7 font-mono text-xs flex-1"
              />
            </div>

            {/* Поле с массивом */}
            <div className="flex gap-2 items-center">
              <Label className="text-xs text-muted-foreground w-24 shrink-0">Поле items</Label>
              <Input
                placeholder="items"
                value={(data.httpRequestPaginationItemsField as string) || ''}
                onChange={(e) => upd({ httpRequestPaginationItemsField: e.target.value })}
                className="h-7 font-mono text-xs flex-1"
              />
            </div>

            {/* Лимит */}
            <div className="flex gap-2 items-center">
              <Label className="text-xs text-muted-foreground w-24 shrink-0">Лимит</Label>
              <Input
                type="number"
                min={1}
                max={100}
                placeholder="10"
                value={(data.httpRequestPaginationLimit as number) ?? 10}
                onChange={(e) => upd({ httpRequestPaginationLimit: parseInt(e.target.value) || 10 })}
                className="h-7 font-mono text-xs w-20"
              />
            </div>

            {/* Переменная offset — только для interactive */}
            {(data.httpRequestPaginationMode as string) !== 'fetch_all' && (
              <div className="flex gap-2 items-center">
                <Label className="text-xs text-muted-foreground w-24 shrink-0">Переменная offset</Label>
                <Input
                  placeholder="page_offset"
                  value={(data.httpRequestPaginationOffsetVar as string) || ''}
                  onChange={(e) => upd({ httpRequestPaginationOffsetVar: e.target.value })}
                  className="h-7 font-mono text-xs flex-1"
                />
              </div>
            )}

            {/* Макс страниц — только для fetch_all */}
            {(data.httpRequestPaginationMode as string) === 'fetch_all' && (
              <div className="flex gap-2 items-center">
                <Label className="text-xs text-muted-foreground w-24 shrink-0">Макс. страниц</Label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  placeholder="20"
                  value={(data.httpRequestPaginationMaxPages as number) ?? 20}
                  onChange={(e) => upd({ httpRequestPaginationMaxPages: parseInt(e.target.value) || 20 })}
                  className="h-7 font-mono text-xs w-20"
                />
              </div>
            )}
          </div>
        )}
      </Section>
    </div>
  );
}
