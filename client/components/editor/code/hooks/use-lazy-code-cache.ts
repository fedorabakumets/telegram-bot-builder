/** @fileoverview Ленивый кэш экспортируемого кода с защитой от устаревших асинхронных ответов. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emptyCodeContent, sameCodeGenerationInput, type CodeFormat, type CodeGenerationInput } from './code-generation-input';
import { generateCodeContent } from './generate-code-content';

/** Незавершённое чтение одного формата. */
interface PendingGeneration {
  /** Маркер, защищающий новый запрос от старого ответа. */
  id: symbol;
  /** Общее ожидание для повторного запроса того же формата. */
  promise: Promise<void>;
}

/** Не показывает файл предыдущего проекта даже до эффекта открытия нового проекта. */
const EMPTY_VISIBLE_CONTENT = emptyCodeContent();

/**
 * Запоминает только ссылки на входы и создаёт файлы по явному запросу просмотра.
 * @param input - Актуальные неизменяемые данные редактора.
 * @param enabled - Видна ли область, которой разрешена загрузка файлов.
 * @returns Кэш, состояние загрузки и стабильные методы генерации.
 */
export function useLazyCodeCache(input: CodeGenerationInput, enabled: boolean) {
  const [codeContent, setCodeContent] = useState(emptyCodeContent);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef(input);
  inputRef.current = input;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const codeContentRef = useRef(codeContent);
  codeContentRef.current = codeContent;
  const cachedInputRef = useRef<CodeGenerationInput | null>(null);
  const loadedFormatsRef = useRef(new Set<CodeFormat>());
  const pendingRef = useRef(new Map<CodeFormat, PendingGeneration>());
  /** Только явно выбранный файл может обновляться вместе с видимой панелью. */
  const requestedFormatRef = useRef<CodeFormat | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; pendingRef.current.clear(); };
  }, []);

  /** Сбрасывает старые файлы только при явном чтении нового снимка. */
  const synchronizeCache = useCallback((snapshot: CodeGenerationInput) => {
    if (sameCodeGenerationInput(cachedInputRef.current, snapshot)) return;
    cachedInputRef.current = snapshot;
    loadedFormatsRef.current.clear();
    const empty = emptyCodeContent();
    codeContentRef.current = empty;
    setCodeContent(empty);
  }, []);

  /** Генерирует выбранный файл напрямую на последних данных без использования кэша. */
  const generateContent = useCallback((format: CodeFormat) => generateCodeContent(inputRef.current, format), []);

  /**
   * Объединяет одинаковые чтения и при изменениях во время загрузки перечитывает последний снимок.
   * @param format - Выбранный формат файла.
   * @param force - Явное обновление в обход готового и незавершённого кэша.
   * @returns Завершение актуальной загрузки либо отсутствие работы у скрытой панели.
   */
  const loadContent = useCallback(async (format: CodeFormat, force = false): Promise<void> => {
    if (!enabledRef.current || !inputRef.current.botData || !mountedRef.current) return;
    requestedFormatRef.current = format;
    synchronizeCache(inputRef.current);
    if (!force && loadedFormatsRef.current.has(format)) return;
    const pending = pendingRef.current.get(format);
    if (!force && pending) return pending.promise;
    const id = Symbol(format);
    setIsLoading(true);
    const promise = (async () => {
      try {
        while (mountedRef.current && enabledRef.current) {
          const snapshot = inputRef.current;
          synchronizeCache(snapshot);
          let content: string;
          try { content = await generateCodeContent(snapshot, format); } catch (error) {
            content = `# Ошибка: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`;
          }
          if (!mountedRef.current || !enabledRef.current || pendingRef.current.get(format)?.id !== id) return;
          if (!sameCodeGenerationInput(snapshot, inputRef.current)) continue;
          const next = { ...codeContentRef.current, [format]: content };
          codeContentRef.current = next;
          loadedFormatsRef.current.add(format);
          setCodeContent(next);
          return;
        }
      } finally {
        if (pendingRef.current.get(format)?.id === id) pendingRef.current.delete(format);
        if (mountedRef.current) setIsLoading(pendingRef.current.size > 0);
      }
    })();
    pendingRef.current.set(format, { id, promise });
    return promise;
  }, [synchronizeCache]);

  /** Скрытые изменения сценария сохраняют null и не запускают эффект на каждом движении. */
  const activeInput = useMemo(() => enabled ? {
    botData: input.botData, projectName: input.projectName, userDatabaseEnabled: input.userDatabaseEnabled,
    projectId: input.projectId, mode: input.mode, defaultToken: input.defaultToken,
    defaultAdminIds: input.defaultAdminIds, customEnvVars: input.customEnvVars,
  } : null, [enabled, input.botData, input.projectName,
    input.userDatabaseEnabled, input.projectId, input.mode, input.defaultToken, input.defaultAdminIds, input.customEnvVars]);
  useEffect(() => {
    if (!activeInput) { requestedFormatRef.current = null; return; }
    const format = requestedFormatRef.current;
    if (format) void loadContent(format);
  }, [activeInput, loadContent]);

  const visibleCodeContent = cachedInputRef.current?.projectId === input.projectId && cachedInputRef.current?.mode === input.mode
    ? codeContent : EMPTY_VISIBLE_CONTENT;
  return { codeContent: visibleCodeContent, setCodeContent, isLoading, loadContent, generateContent, loadedFormatsRef };
}
