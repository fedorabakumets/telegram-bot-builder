/** @fileoverview Автоматическое восстановление названий групп в списке и открытой переписке. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { UserBotData } from '@shared/schema';
import { DialogHeaderIdentity } from '../dialogs-tab/dialog-header-identity';
import { DialogListItem } from '../dialogs-tab/dialog-list-item';
import { groupAccessKey } from './group-access-cache';
import { useSyncGroups } from './use-sync-groups';

/** Исключаем загрузку справочника ботов из запросов синхронизации групп. */
vi.mock('@/hooks/use-project-tokens', () => ({ useProjectTokens: () => [] }));
vi.mock('../../dialog/components/user-avatar', () => ({ UserAvatar: () => null }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

/** У группы уже есть статус доступа, но вместо имени пока сохранён идентификатор. */
const group = { userId: '-1001', firstName: '-1001', chatType: 'supergroup',
  tokenId: 9, isGroup: true, accessStatus: 'available' } as unknown as UserBotData;

/** Открытие по прямой ссылке не требует монтирования списка диалогов. */
it('получает название в шапке без списка', async () => {
  const request = vi.fn(async () => ({ ok: true, json: async () => ({ group: { name: 'Чат по ссылке' } }) }));
  vi.stubGlobal('fetch', request);
  render(<QueryClientProvider client={new QueryClient()}>
    <DialogHeaderIdentity user={group} projectId={12} tokenId={9} />
  </QueryClientProvider>);
  expect(await screen.findByText('Чат по ссылке')).toBeTruthy();
  expect(request).toHaveBeenCalledTimes(1);
});

/**
 * Показывает одну группу одновременно в списке и в заголовке переписки.
 * @param props - Фильтр бота и строки списка
 * @returns Тестовые компоненты диалога
 */
function Dialog({ token, rows }: {
  /** Выбранный бот или общий список. */
  token: number | null;
  /** Группы, полученные с сервера. */
  rows: UserBotData[];
}) {
  useSyncGroups(12, token, rows);
  return <>
    <DialogListItem user={rows[0]} projectId={12} tokenId={9} isSelected onClick={vi.fn()} />
    <DialogHeaderIdentity user={rows[0]} projectId={12} tokenId={9} />
  </>;
}

/** Проверяем оба режима списка и повторное получение устаревших данных. */
it.each([null, 9])('восстанавливает имя один раз и учитывает переименование при фильтре %s', async token => {
  const client = new QueryClient();
  const request = vi.fn().mockResolvedValue({ ok: true, json: async () => ({
    group: { name: 'Чат поддержки' }, accessStatus: 'available',
  }) });
  vi.stubGlobal('fetch', request);
  /** При обновлениях списка сохраняет общий клиент запросов. */
  const view = (row: UserBotData) => <QueryClientProvider client={client}>
    <Dialog token={token} rows={[row, { ...row }]} />
  </QueryClientProvider>;
  const dialog = render(view(group));
  await waitFor(() => expect(screen.getAllByText('Чат поддержки')).toHaveLength(2));
  expect(request.mock.calls[0][0]).toContain('?tokenId=9');
  dialog.rerender(view({ ...group }));
  expect(screen.getAllByText('Чат поддержки')).toHaveLength(2);
  dialog.rerender(view({ ...group, firstName: 'Новый чат поддержки' }));
  await waitFor(() => expect(screen.getAllByText('Новый чат поддержки')).toHaveLength(2));
  expect(request).toHaveBeenCalledTimes(1);
});

/** Один и тот же чат может принадлежать нескольким ботам с разными правами. */
it('в общей области разделяет имена по токенам и пропускает недоступных ботов', async () => {
  const client = new QueryClient();
  const request = vi.fn(async (url: string) => ({
    ok: true, json: async () => ({ group: { name: url.includes('tokenId=9') ? 'Первый' : 'Второй' } }),
  }));
  vi.stubGlobal('fetch', request);
  const rows = [group, { ...group, tokenId: 10, firstName: '' },
    { ...group, tokenId: 11, accessStatus: 'kicked' },
    { ...group, tokenId: 12, accessStatus: 'error' },
    { ...group, tokenId: null }] as UserBotData[];
  render(<QueryClientProvider client={client}><Dialog token={null} rows={rows} /></QueryClientProvider>);
  await waitFor(() => expect(screen.getAllByText('Первый')).toHaveLength(2));
  expect(client.getQueryData(groupAccessKey(12, 10, '-1001'))).toMatchObject({ name: 'Второй' });
  expect(request).toHaveBeenCalledTimes(2);
});
