/** @fileoverview Передача запроса с пустого холста в палитру текущего редактора. */
import { createContext, useContext, useState, type ReactNode } from 'react';

/** Запрос сохраняется до появления панели и поля поиска. */
const PaletteRequest = createContext<{
  /** Холст ожидает открытия списка элементов. */
  pending: boolean;
  /** Устанавливает или завершает запрос. */
  setPending: (pending: boolean) => void;
} | null>(null);

/**
 * Связывает палитру с холстом в обеих компоновках.
 * @param props - Содержимое редактора.
 * @returns Контекст запроса на открытие палитры.
 */
export function PaletteRequestProvider({ children }: { /** Содержимое редактора. */ children: ReactNode }) {
  const [pending, setPending] = useState(false);
  return <PaletteRequest.Provider value={{ pending, setPending }}>{children}</PaletteRequest.Provider>;
}

/**
 * Получает запрос текущего редактора.
 * @returns Состояние запроса либо null за пределами редактора.
 */
export function usePaletteRequest() {
  return useContext(PaletteRequest);
}
