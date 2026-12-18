/** @fileoverview Независимые окна аккаунтов с изоляцией по владельцу и проекту. */
import { useEffect, useState } from 'react';

/**
 * Запоминает открытые окна и переносит выбранное на передний план.
 * @param scope - Владелец и проект.
 * @param selected - Выбранный аккаунт.
 * @returns Окна и действия закрытия и фокуса.
 */
export function useAccountWindows(scope: string, selected?: string) {
  const [state, setState] = useState<{ /** Область окон. */ scope: string; /** Порядок окон. */ ids: string[] }>({ scope, ids: [] });
  useEffect(() => {
    setState(previous => {
      const ids = previous.scope === scope ? previous.ids : [];
      return { scope, ids: selected ? [...ids.filter(id => id !== selected), selected] : ids };
    });
  }, [scope, selected]);
  /** Переносит окно в конец списка, если оно ещё не на переднем плане. @param id - Аккаунт окна. */
  function focus(id: string) {
    setState(previous => previous.scope === scope && previous.ids[previous.ids.length - 1] !== id
      ? { scope, ids: [...previous.ids.filter(value => value !== id), id] } : previous);
  }
  /** Закрывает только указанное окно. @param id - Аккаунт окна. */
  function close(id: string) { setState(previous => ({ scope, ids: previous.ids.filter(value => value !== id) })); }
  return { ids: state.scope === scope ? state.ids : [], focus, close };
}
