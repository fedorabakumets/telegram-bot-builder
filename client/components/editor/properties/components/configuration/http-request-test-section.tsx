/** @fileoverview Ручная проверка текущего HTTP-запроса и просмотр последнего ответа в панели ноды. */
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, Play } from 'lucide-react';
import type { Node } from '@shared/schema';
import type { OperationTemplate } from '@shared/api-collections/types';
import { splitHttpPathUrl } from '@shared/http-request-path';
import { Button } from '@/components/ui/button';
import { useHttpTestResult } from '../../hooks/use-http-test-result';
import { HttpRequestTestInputs, parseHttpTestVariables } from './http-request-test-inputs';
import { HttpTestResponseViewer } from './http-test-response-viewer';
import { useHttpRequestTest } from './use-http-request-test';
import { httpTestExamples } from './http-test-examples';
import { applyHttpTestQueryExamples, httpTestQueryExamples } from './http-test-query-examples';
import { readHttpTestVariable } from './http-test-variable-references';

interface Props {
  /** Проект, в котором доступна проверка. */
  projectId: number;
  /** Текущий черновик HTTP-ноды. */
  node: Node;
  /** Метаданные операции с публичными примерами полей. */
  guide?: OperationTemplate;
  /** Адрес, отображаемый редактором вместе с параметрами строки запроса. */
  displayUrl?: string;
}

/**
 * Выполняет один запрос по нажатию и раскрывает полученный ответ.
 * @param props - Проект и выбранная HTTP-нода.
 * @returns Панель проверки с необязательными переменными и выбором бота.
 */
export function HttpRequestTestSection({ projectId, node, guide, displayUrl }: Props) {
  const stored = useHttpTestResult(projectId, node.id);
  return <RequestTestForm key={JSON.stringify([stored.ownerId, projectId, node.id])} projectId={projectId} node={node} guide={guide}
    displayUrl={displayUrl} stored={stored} />;
}

/**
 * Изолирует тестовые переменные, выбор бота и выполняемый запрос в пределах аккаунта и ноды.
 * @param props - Запрос и хранилище последнего результата для текущего владельца.
 * @returns Элементы запуска и просмотра результата.
 */
function RequestTestForm({ projectId, node, guide, displayUrl, stored }: Props & {
  /** Сохранённое значение и операции над результатом выбранной ноды. */
  stored: ReturnType<typeof useHttpTestResult>;
}) {
  const [inputsOpen, setInputsOpen] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const [editedText, setText] = useState<string>();
  const [tokenId, setTokenId] = useState<number>();
  const [examplesOpened, setExamplesOpened] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ /** Поле, которое нужно заполнить перед проверкой. */ field: 'textarea' | 'select' }>();
  const inputsRef = useRef<HTMLDivElement>(null);
  const prefix = useId();
  const test = useHttpRequestTest(projectId, node.id);
  const result = test.result ?? stored.result;
  /** Объединяет примеры переменных и пустых параметров в одном тестовом JSON. */
  const queryExamples = examplesOpened ? httpTestQueryExamples(node.data, guide) : [];
  const variableExamples = parseHttpTestVariables(httpTestExamples(node.data, guide)).variables;
  const examples = { ...Object.fromEntries(queryExamples.map(field => [field.name, field.value])), ...variableExamples };
  const text = editedText ?? (examplesOpened && Object.keys(examples).length ? JSON.stringify(examples, null, 2) : '');
  const parsed = parseHttpTestVariables(text);
  /** Явный null считается заданным значением, чтобы показать ответ внешнего API. */
  const missing = Object.keys(variableExamples ?? {})
    .filter(name => readHttpTestVariable(parsed.variables ?? {}, name) === undefined);
  /** Показывает пустые параметры адреса рядом с тестовым JSON. */
  const query = new URLSearchParams(splitHttpPathUrl(displayUrl ?? node.data.httpRequestUrl ?? '').suffix.split('#', 1)[0]);
  const queryValues = new Map<string, string>();
  /** Проверка собственных полей совместима с целевой библиотекой JavaScript проекта. */
  for (const { name } of queryExamples) {
    if (!parsed.variables || !Object.prototype.hasOwnProperty.call(parsed.variables, name)) continue;
    const value = parsed.variables[name];
    if (typeof value === 'string') queryValues.set(name, value);
    else if (value !== null) queryValues.set(name, JSON.stringify(value));
  }
  const emptyQueryNames = [...new Set([...query].filter(([name, value]) => name && value === '' && !queryValues.has(name)).map(([name]) => name))].slice(0, 5);
  const batch = Boolean(node.data.httpRequestBatchEnabled);
  const hasUrl = Boolean(node.data.httpRequestUrl?.trim());
  const blocked = test.pending || batch || !hasUrl || Boolean(parsed.error);
  /** Для шаблона Telegram сначала требуется выбрать подключение. */
  const needsBot = tokenId === undefined &&
    /^https:\/\/api\.telegram\.org(?::443)?\/bot\{(?:token|bot_token)\}\//i.test(node.data.httpRequestUrl ?? '');
  const InputsIcon = inputsOpen ? ChevronDown : ChevronRight;
  const ResultIcon = resultOpen ? ChevronDown : ChevronRight;
  const preflightMessage = needsBot ? 'Выберите подключение бота.' : missing.length
    ? 'Добавьте недостающие переменные в тестовый JSON.' : undefined;

  /** Переносит фокус после раскрытия параметров и прокручивает панель к полю. */
  useEffect(() => {
    if (focusRequest) inputsRef.current?.querySelector<HTMLElement>(focusRequest.field)?.focus();
  }, [focusRequest]);

  /** Раскрывает настройки, сохраняя введённые значения в текущей панели. */
  function toggleInputs() {
    if (!inputsOpen) setExamplesOpened(true);
    setInputsOpen(!inputsOpen);
  }

  /** Сохраняет только полученный ответ актуальной попытки. */
  async function run() {
    if (blocked || !parsed.variables) return;
    if (needsBot || missing.length) {
      setExamplesOpened(true);
      setInputsOpen(true);
      setFocusRequest({ field: needsBot ? 'select' : 'textarea' });
      return;
    }
    setFocusRequest(undefined);
    const response = await test.run({ data: applyHttpTestQueryExamples(node.data, queryValues),
      ...(Object.keys(parsed.variables).length > 0 && { variables: parsed.variables }),
      ...(tokenId !== undefined && { tokenId }) });
    if (!response) return;
    setTemporary(!stored.saveResult(response));
    setResultOpen(true);
  }

  /** Располагает действие и результат проверки сразу под URL запроса. */
  return <section className="mt-3 min-w-0 space-y-2 border-t pt-3" aria-label="Проверка HTTP-запроса">
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="secondary" disabled={blocked} onClick={run}
        aria-describedby={prefix + '-hint'} className="h-8 w-full gap-1.5 px-2.5 text-xs">
        {test.pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
        {test.pending ? <span role="status">Выполняется…</span> : 'Проверить запрос'}
      </Button>
      {test.pending && <Button type="button" size="sm" variant="ghost" onClick={test.cancel}
        className="h-8 px-2 text-xs">Отменить проверку</Button>}
    </div>
    <p id={prefix + '-hint'} className="text-xs leading-relaxed text-muted-foreground">
      {batch ? 'Проверка доступна для одиночного запроса. Отключите пакетный режим.'
        : !hasUrl ? 'Укажите URL для проверки.'
        : needsBot ? 'Выберите подключение бота в параметрах проверки.'
        : missing.length ? 'Заполните тестовые значения в параметрах проверки.'
        : node.data.httpRequestEnablePagination ? 'Будет отправлен один запрос по указанному URL без перехода к следующим страницам.'
        : 'Кнопка отправляет реальный запрос по указанному URL.'}
    </p>
    {focusRequest && preflightMessage && <p role="alert" className="text-xs text-destructive">{preflightMessage}</p>}
    {!batch && <div>
      <button type="button" aria-expanded={inputsOpen} aria-controls={prefix + '-inputs'} disabled={test.pending}
        onClick={toggleInputs} className="inline-flex min-h-7 items-center gap-1 rounded text-xs font-medium hover:underline disabled:opacity-60">
        <InputsIcon aria-hidden className="size-3.5" />Параметры проверки
      </button>
      {inputsOpen && <div ref={inputsRef} id={prefix + '-inputs'} className="mt-1">
        <HttpRequestTestInputs projectId={projectId} variablesText={text} botTokenId={tokenId} disabled={test.pending}
          emptyQueryNames={emptyQueryNames} exampleQueryNames={queryExamples.map(field => field.name)} missingVariables={missing}
          onVariablesTextChange={setText} onBotTokenIdChange={setTokenId} />
      </div>}
    </div>}
    {test.error && <p role="alert" className="break-words text-xs text-destructive">{test.error}</p>}
    {result && <div className="min-w-0 border-t pt-2">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <button type="button" aria-expanded={resultOpen} aria-controls={prefix + '-result'}
          onClick={() => setResultOpen(!resultOpen)} className="inline-flex min-h-7 items-center gap-1 rounded text-xs font-semibold hover:underline">
          <ResultIcon aria-hidden className="size-3.5" />Результат проверки
        </button>
        <Button type="button" size="sm" variant="ghost" disabled={test.pending} className="h-7 px-1.5 text-xs"
          onClick={() => { test.reset(); stored.clearResult(); setResultOpen(false); }}>Очистить результат</Button>
      </div>
      {resultOpen && <div id={prefix + '-result'} className="mt-1 min-w-0">
        {(test.error || test.pending) && <p className="mb-1 text-xs text-muted-foreground">Показан ответ предыдущей проверки.</p>}
        {temporary && <p className="mb-1 text-xs text-muted-foreground">Этот ответ доступен до закрытия панели.</p>}
        <HttpTestResponseViewer result={result} responseVariable={node.data.httpRequestResponseVariable ?? 'response'} guide={guide} />
      </div>}
    </div>}
  </section>;
}
