/** @fileoverview Активный терминал выбирается внутри текущего проекта без удаления глобально открытых вкладок. */
import { useEffect } from 'react';
import { useActiveTerminals, type TerminalInfo } from '../bot/contexts/ActiveTerminalsContext';
import { useBotQueries } from '../bot/hooks/use-bot-queries';
import { getBotDisplayName } from '../bot/contexts/bot-control-utils';

/** Возвращает устойчивый ключ текущего запуска или сохранённой истории. */
export function projectTerminalKey(terminal: TerminalInfo): string {
  return terminal.tabType === 'history' ? `history_${terminal.launchId}` : `${terminal.projectId}_${terminal.tokenId}`;
}

/**
 * Предпочитает существующую локальную вкладку, затем запущенного бота выбранного проекта.
 * @param currentProjectId - Проект текущей рабочей области.
 * @returns Локальный активный терминал либо отсутствие выбора и актуальные статусы для его отображения.
 */
export function useProjectTerminalSelection(currentProjectId?: number) {
  const { activeTerminalId, terminals, addTerminal, setActiveTerminalById } = useActiveTerminals();
  const { allTokensFlat, allBotStatuses } = useBotQueries({ includeBotInfo: false });
  /** Уже открытая история не зависит от задержки загрузки метаданных или удаления токена. */
  const local = terminals.filter(terminal => currentProjectId == null || terminal.projectId === currentProjectId);
  const active = local.find(terminal => projectTerminalKey(terminal) === activeTerminalId);
  useEffect(() => {
    if (active) return;
    if (local.length) { setActiveTerminalById(projectTerminalKey(local[0])); return; }
    const token = allTokensFlat.find(candidate => (currentProjectId == null || candidate.projectId === currentProjectId) &&
      allBotStatuses.some(status => status.tokenId === candidate.id && status.status === 'running'));
    if (token) addTerminal({ projectId: token.projectId, tokenId: token.id,
      botName: getBotDisplayName(token, `Бот #${token.id}`), isRunning: true });
  }, [active, local, allTokensFlat, allBotStatuses, currentProjectId, setActiveTerminalById, addTerminal]);
  return { active, allBotStatuses };
}
