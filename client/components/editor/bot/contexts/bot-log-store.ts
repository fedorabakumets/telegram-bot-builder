/** @fileoverview Синхронный кеш строк с подписками по боту и сохранением порядка команд. */
import { replaceCurrentLaunchSnapshot } from './current-launch-log-snapshot';

/** Одна строка вывода. */
export interface BotLogEntry {
  /** Идентификатор записи. */
  id: string;
  /** Содержимое записи. */
  content: string;
  /** Поток вывода. */
  type: 'stdout' | 'stderr';
  /** Время записи. */
  timestamp: Date;
}
/** Стабильная пустая выборка. */
const EMPTY_LOGS: BotLogEntry[] = [];
/** Сравнивает смысл снимков, включая пересозданные Date. */
function equalLines(a: BotLogEntry[], b: BotLogEntry[]): boolean {
  return a.length === b.length && a.every((line, i) => line.id === b[i].id && line.content === b[i].content
    && line.type === b[i].type && line.timestamp.getTime() === b[i].timestamp.getTime());
}
/** Создаёт независимый кеш провайдера со стабильными командами и снимками. */
export function createBotLogStore() {
  let logs: Record<string, BotLogEntry[]> = {};
  const all = new Set<() => void>();
  const keys = new Map<string, Set<() => void>>();
  /** Не публикует идентичный снимок; команды применяются сразу без отложенного воскрешения. */
  const write = (key: string, lines: BotLogEntry[]) => {
    if (equalLines(logs[key] ?? EMPTY_LOGS, lines)) return;
    logs = { ...logs, [key]: lines };
    keys.get(key)?.forEach(listener => listener()); all.forEach(listener => listener());
  };
  /** Читает стабильную выборку без копии массива. */
  const getLogs = (key: string) => logs[key] ?? EMPTY_LOGS;
  const actions = {
    /** Дедуплицирует два транспорта, ограничивая живой буфер тысячей строк. */
    addLog(key: string, entry: BotLogEntry) {
      const current = getLogs(key);
      if (current.some(line => line.id === entry.id)) return;
      const last = current[current.length - 1];
      if (last && last.content === entry.content && last.type === entry.type
        && Math.abs(last.timestamp.getTime() - entry.timestamp.getTime()) < 500) return;
      const next = [...current, entry].slice(-1000);
      if (last && last.timestamp.getTime() > entry.timestamp.getTime()) next.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
      write(key, next);
    },
    /** Сливает HTTP-историю с живым потоком без публикации равного снимка. */
    hydrateLogs(key: string, entries: BotLogEntry[]) {
      if (!entries.length) return;
      const byId = new Map(getLogs(key).map(line => [line.id, line]));
      entries.forEach(line => byId.set(line.id, line));
      write(key, Array.from(byId.values()).sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()).slice(-1000));
    },
    /** Сохраняет новые события поверх авторитетного снимка запуска. */
    replaceLaunchLogs(key: string, entries: BotLogEntry[], requestedAt: number) {
      write(key, replaceCurrentLaunchSnapshot(getLogs(key), entries, requestedAt));
    },
    /** Очищает поток, не уведомляя при уже пустом кеше. */
    clearLogs(key: string) { write(key, EMPTY_LOGS); },
  };
  return {
    actions, getLogs,
    /** Снимок всего кеша только для совместимого старого API. */
    getSnapshot: () => logs,
    /** Подписывает старый API на любые изменения. */
    subscribe(listener: () => void) { all.add(listener); return () => { all.delete(listener); }; },
    /** Подписывает один терминал и удаляет пустую группу после отключения. */
    subscribeKey(key: string | null, listener: () => void) {
      if (!key) return () => {};
      let group = keys.get(key);
      if (!group) { group = new Set(); keys.set(key, group); }
      group.add(listener);
      return () => { group.delete(listener); if (!group.size) keys.delete(key); };
    },
  };
}
