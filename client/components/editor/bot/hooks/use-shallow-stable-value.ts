/** @fileoverview Стабильная ссылка снимка при неизменных полях контекста или результата мутации. */
import { useRef } from 'react';
/**
 * Не распространяет обновление контекста из-за новой оболочки того же снимка.
 * @param value - Объект либо массив с неизменяемыми вложенными значениями.
 * @returns Предыдущая ссылка, если состав и значения полей совпадают.
 */
export function useShallowStableValue<T extends object>(value: T): T {
  const previous = useRef(value);
  const keys = Object.keys(value) as (keyof T)[];
  if (keys.length !== Object.keys(previous.current).length || keys.some(key => !Object.prototype.hasOwnProperty.call(previous.current, key) || !Object.is(value[key], previous.current[key]))) previous.current = value;
  return previous.current;
}
