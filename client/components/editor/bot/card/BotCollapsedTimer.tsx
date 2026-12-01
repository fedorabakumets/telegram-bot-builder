/** @fileoverview Изолированный секундный таймер заголовка свёрнутого работающего бота. */
import { useBotElapsedSeconds } from '../contexts/bot-elapsed-context';
import { formatExecutionTime } from '../contexts/bot-control-utils';

/**
 * Подписывает на время только короткую подпись, сохраняя заголовок и настройки неподвижными.
 * @param props - Идентификатор работающего токена.
 * @returns Подпись времени либо отсутствие ещё не начавшегося таймера.
 */
export function BotCollapsedTimer({ tokenId }: { /** Идентификатор токена. */ tokenId: number }) {
  const elapsed = useBotElapsedSeconds()[tokenId] ?? 0;
  return elapsed > 0 ? <span className="text-xs text-muted-foreground" data-testid={`bot-collapsed-timer-${tokenId}`}>
    ⏱ {formatExecutionTime(elapsed)}
  </span> : null;
}
