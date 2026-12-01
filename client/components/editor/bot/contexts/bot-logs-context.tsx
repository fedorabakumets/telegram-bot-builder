/** @fileoverview Команды логов и подписки по боту; старый API полного кеша сохранён. */
import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createBotLogStore } from './bot-log-store';

/** Контекст не меняет ссылку при поступлении строк. */
const BotLogStoreContext = createContext<ReturnType<typeof createBotLogStore> | null>(null);

/** Провайдер независимого кеша приложения.
 * @param props - Вложенное приложение.
 * @returns Стабильный контекст хранилища.
 */
export function BotLogsProvider({ children }: { /** Вложенное приложение. */ children: ReactNode }) {
  const [store] = useState(createBotLogStore);
  return <BotLogStoreContext.Provider value={store}>{children}</BotLogStoreContext.Provider>;
}

/** Возвращает стабильный кеш текущего провайдера. */
function useLogStore() {
  const store = useContext(BotLogStoreContext);
  if (!store) throw new Error('Логи должны использоваться внутри BotLogsProvider');
  return store;
}

/** Совместимый старый API с подпиской на весь кеш.
 * @returns Все логи и стабильные команды.
 */
export function useBotLogs() {
  const store = useLogStore();
  const logs = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return useMemo(() => ({ logs, getLogs: store.getLogs, ...store.actions }), [logs, store]);
}

/** Возвращает команды без подписки на содержимое терминалов. */
export function useBotLogActions() { return useLogStore().actions; }

/** Подписывает отображение только на выбранный ключ.
 * @param key - Ключ проекта/токена либо отсутствие потока.
 * @returns Стабильная выборка до изменения этого ключа.
 */
export function useBotLogLines(key: string | null) {
  const store = useLogStore();
  const subscribe = useCallback((listener: () => void) => store.subscribeKey(key, listener), [store, key]);
  const snapshot = useCallback(() => store.getLogs(key ?? ''), [store, key]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
