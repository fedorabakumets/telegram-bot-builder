/** @fileoverview Настоящие карточки не обновляют настройки по секундному таймеру и сохраняют формы после сворачивания. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { BotProject, BotToken } from '@shared/schema';
import { BotCard } from './BotCard';
import { BotElapsedProvider } from '../contexts/bot-elapsed-context';

const counts = vi.hoisted(() => ({ avatars: 0, settings: 0, info: 0 }));
vi.mock('./BotAvatar', () => ({ BotAvatar: () => { counts.avatars++; return <span>Аватар</span>; } }));
vi.mock('./BotCardInfo', () => ({ BotCardInfo: () => { counts.info++; return null; } }));
vi.mock('./BotActions', () => ({ BotActions: () => null }));
vi.mock('../DeleteBotConfirmDialog', () => ({ DeleteBotConfirmDialog: () => null }));
vi.mock('./BotEnvPanel', () => ({ BotEnvPanel: () => null }));
vi.mock('./use-env-pending-changes', () => ({ useEnvPendingChanges: () => ({
  changesCount: 0, isSaving: false, getPendingValue: () => undefined,
}) }));
vi.mock('@/components/editor/header/hooks/use-telegram-auth', () => ({
  useTelegramAuth: () => ({ user: null, isTelegramUser: () => false }),
}));
vi.mock('../bot-control-context', () => ({ useBotControl: () => ({
  allBotStatuses: [], deleteBotMutation: {}, getStatusBadge: () => null,
}) }));
vi.mock('./BotSettingsGrid', () => ({
  /** Имитирует локальный незавершённый ввод настоящей формы настроек. */
  BotSettingsGrid: () => {
    counts.settings++;
    const [draft, setDraft] = useState('');
    return <input aria-label="Черновик настройки" value={draft} onChange={event => setDraft(event.target.value)} />;
  },
}));

beforeEach(() => {
  counts.avatars = 0; counts.settings = 0; counts.info = 0;
  vi.useFakeTimers(); vi.setSystemTime(100000);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

/** Создаёт реальные карточки и настоящий секундный провайдер без сетевого окружения.
 * @param count - Количество ботов.
 * @param collapsed - Начальная свёрнутость.
 * @param firstTokenId - Первый идентификатор; восьмой бот считается запущенным.
 * @returns Результат монтирования рабочих карточек.
 */
function fixture(count = 67, collapsed = true, firstTokenId = 1) {
  const project = { id: 12, name: 'Проект', defaultLaunchMode: 'polling' } as BotProject;
  return render(<BotElapsedProvider statuses={[]} localStartTimesRef={{ current: { 8: 90000 } }}>
    {Array.from({ length: count }, (_, index) => {
      const id = firstTokenId + index;
      const token = { id, name: `Бот ${id}`, botFirstName: `Бот ${id}`, isActive: 1 } as BotToken;
      return <BotCard key={id} token={token} project={project} projectBotInfo={undefined}
        isThisTokenRunning={id === 8} defaultCollapsed={collapsed} />;
    })}
  </BotElapsedProvider>);
}

it('67 свёрнутых карточек не монтируют настройки и не перерисовывают аватары из-за одного работающего таймера', () => {
  fixture();
  expect(counts.settings).toBe(0); expect(counts.info).toBe(0);
  const avatarRenders = counts.avatars;
  act(() => vi.advanceTimersByTime(1000));
  const first = screen.getByTestId('bot-collapsed-timer-8').textContent;
  act(() => vi.advanceTimersByTime(2000));
  expect(screen.getByTestId('bot-collapsed-timer-8').textContent).not.toBe(first);
  expect(counts.avatars).toBe(avatarRenders);
  expect(counts.settings).toBe(0); expect(counts.info).toBe(0);
});

it('первое раскрытие монтирует настройки, повторное сохраняет незавершённый ввод', () => {
  fixture(1);
  fireEvent.click(screen.getAllByRole('button', { name: 'Развернуть карточку' })[0]);
  const input = screen.getByRole('textbox', { name: 'Черновик настройки' });
  fireEvent.change(input, { target: { value: 'Не потерять черновик' } });
  fireEvent.click(screen.getAllByRole('button', { name: 'Свернуть карточку' })[0]);
  fireEvent.click(screen.getAllByRole('button', { name: 'Развернуть карточку' })[0]);
  expect(screen.getByRole('textbox', { name: 'Черновик настройки' })).toBe(input);
  expect(input).toHaveValue('Не потерять черновик');
});

it('развёрнутый таймер обновляет только время, не выполняя повторный рендер настроек и заголовка', () => {
  fixture(1, false, 8);
  const before = { ...counts };
  const timer = screen.getByTestId('timer-display-bot-card');
  const first = timer.textContent;
  act(() => vi.advanceTimersByTime(3000));
  expect(timer.textContent).not.toBe(first);
  expect(counts).toEqual(before);
});
