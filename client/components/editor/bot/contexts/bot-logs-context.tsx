/**
 * @fileoverview Контекст для глобального хранения логов ботов
 *
 * Этот модуль предоставляет контекст и хук для доступа к логам ботов,
 * которые сохраняются при переключении между вкладками приложения.
 *
 * @module BotLogsContext
 */

import { createContext, useContext, useState, useCallback, useMemo, ReactNode } from 'react';
import { replaceCurrentLaunchSnapshot } from './current-launch-log-snapshot';

/**
 * Тип для одной строки лога
 */
interface LogEntry {
  /** Уникальный идентификатор строки */
  id: string;
  /** Текст события */
  content: string;
  /** Поток вывода */
  type: 'stdout' | 'stderr';
  /** Время события */
  timestamp: Date;
}

/**
 * Тип для хранилища логов по ключу проекта/токена
 */
interface BotLogsStore {
  /** Строки по ключу бота */
  logs: Record<string, LogEntry[]>;
  /** Добавить событие живого потока */
  addLog: (key: string, entry: LogEntry) => void;
  /** Получить строки бота */
  getLogs: (key: string) => LogEntry[];
  /** Загрузить или слить логи из БД (по id без дублей) */
  hydrateLogs: (key: string, entries: LogEntry[]) => void;
  /** Заменить кеш выборкой текущего запуска с сохранением новых событий */
  replaceLaunchLogs: (key: string, entries: LogEntry[], requestedAt: number) => void;
  /** Очистить строки бота */
  clearLogs: (key: string) => void;
}

const BotLogsContext = createContext<BotLogsStore | null>(null);
/** Стабильные команды не подписывают редактор на каждую строку вывода. */
const BotLogActionsContext = createContext<Omit<BotLogsStore, 'logs' | 'getLogs'> | null>(null);
/** Неизменная пустая выборка не запускает прокрутку терминала из-за логов другого бота. */
const EMPTY_LOGS: LogEntry[] = [];

/**
 * Провайдер контекста логов ботов
 */
export function BotLogsProvider({ children }: { children: ReactNode }) {
  const [logs, setLogs] = useState<Record<string, LogEntry[]>>({});

  const addLog = useCallback((key: string, entry: LogEntry) => {
    setLogs(prev => {
      const currentLogs = prev[key] || [];
      if (currentLogs.some(e => e.id === entry.id)) return prev;
      const last = currentLogs[currentLogs.length - 1];
      if (last && last.content === entry.content && last.type === entry.type &&
          Math.abs(last.timestamp.getTime() - entry.timestamp.getTime()) < 500) {
        return prev;
      }
      const updatedLogs = [...currentLogs, entry]
        .slice(-1000);
      /** Живой поток уже упорядочен; сортировка нужна только запоздавшей строке. */
      if (last && last.timestamp.getTime() > entry.timestamp.getTime()) {
        updatedLogs.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
      }
      return { ...prev, [key]: updatedLogs };
    });
  }, []);

  const hydrateLogs = useCallback((key: string, entries: LogEntry[]) => {
    if (entries.length === 0) return;
    setLogs(prev => {
      const byId = new Map<string, LogEntry>();
      for (const e of prev[key] || []) byId.set(e.id, e);
      for (const e of entries) byId.set(e.id, e);
      const merged = Array.from(byId.values())
        .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
        .slice(-1000);
      return { ...prev, [key]: merged };
    });
  }, []);

  const getLogs = useCallback((key: string) => logs[key] ?? EMPTY_LOGS, [logs]);

  /**
   * Синхронизирует текущий запуск с БД и удаляет строки прежних запусков.
   * @param key - Ключ проекта и токена
   * @param entries - Снимок последнего запуска
   * @param requestedAt - Время начала загрузки снимка
   */
  const replaceLaunchLogs = useCallback((key: string, entries: LogEntry[], requestedAt: number) => {
    setLogs(prev => ({ ...prev, [key]: replaceCurrentLaunchSnapshot(prev[key] || [], entries, requestedAt) }));
  }, []);

  const clearLogs = useCallback((key: string) => {
    setLogs(prev => prev[key]?.length ? ({ ...prev, [key]: [] }) : prev);
  }, []);

  /** Команды сохраняют ссылки при поступлении новых строк любого бота. */
  const actions = useMemo(() => ({ addLog, hydrateLogs, replaceLaunchLogs, clearLogs }),
    [addLog, hydrateLogs, replaceLaunchLogs, clearLogs]);

  return (
    <BotLogActionsContext.Provider value={actions}>
      <BotLogsContext.Provider value={{ logs, getLogs, ...actions }}>
        {children}
      </BotLogsContext.Provider>
    </BotLogActionsContext.Provider>
  );
}

/**
 * Хук для доступа к контексту логов ботов
 */
export function useBotLogs() {
  const context = useContext(BotLogsContext);
  if (!context) {
    throw new Error('useBotLogs должен использоваться внутри BotLogsProvider');
  }
  return context;
}

/**
 * Предоставляет команды без подписки на содержимое всех терминалов.
 * @returns Стабильные действия хранилища логов.
 */
export function useBotLogActions() {
  const actions = useContext(BotLogActionsContext);
  if (!actions) throw new Error('useBotLogActions должен использоваться внутри BotLogsProvider');
  return actions;
}
