/** @fileoverview Изолированный секундный счётчик времени работы без перерендера холста и управления ботами. */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { BotStatusResponse } from '../bot-types';

/** Неизменная пустая выборка для карточек вне панели управления. */
const EMPTY_ELAPSED: Record<number, number> = {};
/** Только отображение времени подписывается на секундное обновление. */
const BotElapsedContext = createContext(EMPTY_ELAPSED);

/** Свойства изолированного таймера. */
interface BotElapsedProviderProps {
  /** Содержимое панели, сохраняющееся между тиками таймера. */
  children: ReactNode;
  /** Последний серверный снимок процессов. */
  statuses: BotStatusResponse[];
  /** Локальное подтверждение старта до появления серверного снимка. */
  localStartTimesRef: { /** Время запуска по идентификатору токена. */ current: Record<number, number> };
}

/**
 * Обновляет только читателей времени, сохраняя общий контекст управления неизменным.
 * @param props - Серверные статусы и локальные моменты запуска.
 * @returns Провайдер времени для карточек списка.
 */
export function BotElapsedProvider({ children, statuses, localStartTimesRef }: BotElapsedProviderProps) {
  const [elapsed, setElapsed] = useState(EMPTY_ELAPSED);
  const statusesRef = useRef(statuses);
  statusesRef.current = statuses;
  useEffect(() => {
    /** Собирает длительности, не вызывая секундный setState у владельца панели. */
    const update = () => {
      const next: Record<number, number> = {};
      const now = Date.now();
      for (const bot of statusesRef.current) {
        if (bot.status !== 'running') continue;
        const tokenId = bot.instance?.tokenId ?? bot.tokenId;
        if (!tokenId) continue;
        const serverStart = bot.instance?.startedAt;
        const startedAt = serverStart instanceof Date ? serverStart.getTime()
          : serverStart ? Date.parse(String(serverStart)) : localStartTimesRef.current[tokenId];
        if (startedAt) next[tokenId] = Math.floor((now - startedAt) / 1000);
      }
      for (const [tokenId, startedAt] of Object.entries(localStartTimesRef.current)) {
        if (!(tokenId in next)) next[Number(tokenId)] = Math.floor((now - startedAt) / 1000);
      }
      setElapsed(previous => Object.keys(previous).length === Object.keys(next).length
        && Object.keys(next).every(key => previous[Number(key)] === next[Number(key)]) ? previous : next);
    };
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [localStartTimesRef]);
  return <BotElapsedContext.Provider value={elapsed}>{children}</BotElapsedContext.Provider>;
}

/**
 * Подписывает карточку списка на время работы, не затрагивая холст.
 * @returns Секунды работы по идентификаторам токенов.
 */
export function useBotElapsedSeconds(): Record<number, number> {
  return useContext(BotElapsedContext);
}
