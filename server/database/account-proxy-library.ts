/** @fileoverview Транзакционное хранение нескольких прокси одной карточки Telegram. */
import { and, eq } from 'drizzle-orm';
import { projectTelegramAccounts as accounts } from '@shared/schema';
import type { ProjectTelegramAccountProxyInput as Input } from '@shared/project-telegram-accounts';
import { db } from './db';
import { assertProjectTelegramAccountEditable } from './project-telegram-account-edit-lock';
import { lockTelegramAccountProject, type ProjectTelegramAccountTransaction as Tx } from './project-telegram-accounts-queries';
import {
  AccountProxyLibraryError, chooseEntry, decodeLibrary, encodeLibrary, proxyMetadata, saveEntry, type ProxyLibrary,
} from './account-proxy-library-model';

export { AccountProxyLibraryError };

/**
 * Читает только настройки прокси, блокируя запись перед изменением.
 * @param projectId - Проект.
 * @param accountId - Карточка.
 * @param tx - Транзакция записи с заблокированным проектом.
 * @returns Состояние библиотеки либо отсутствие карточки.
 */
export async function readProxyLibrary(projectId: number, accountId: number, tx?: Tx) {
  const query = (tx ?? db).select({ proxy: accounts.proxy, proxySecret: accounts.proxySecret }).from(accounts)
    .where(and(eq(accounts.projectId, projectId), eq(accounts.id, accountId)));
  const [row] = await (tx ? query.for('update') : query);
  return row ? decodeLibrary(projectId, accountId, row.proxy, row.proxySecret) : undefined;
}

/**
 * Формирует ответ клиенту без учётных данных.
 * @param library - Список карточки.
 * @returns Публичные поля с признаком выбора.
 */
function publicEntries(library?: ProxyLibrary) {
  if (!library) throw new AccountProxyLibraryError('Аккаунт не найден');
  const { current, saved } = library;
  const entries = current ? [current, ...saved] : saved;
  return entries.map(item => ({ id: item.id, active: item === current, ...proxyMetadata(item.input) }));
}

/**
 * Возвращает список одного аккаунта.
 * @param projectId - Проект.
 * @param accountId - Карточка.
 * @returns Безопасные данные всех прокси.
 */
export async function listAccountProxies(projectId: number, accountId: number) {
  return publicEntries(await readProxyLibrary(projectId, accountId));
}

/**
 * Сохраняет список под блокировками проекта и карточки.
 * @param projectId - Проект.
 * @param accountId - Карточка.
 * @param edit - Изменение без переключения подключения.
 * @returns Обновлённые публичные данные.
 */
function updateLibrary(projectId: number, accountId: number, edit: (library: ProxyLibrary) => void) {
  return db.transaction(async tx => {
    if (!await lockTelegramAccountProject(tx, projectId)) throw new AccountProxyLibraryError('Проект не найден');
    await assertProjectTelegramAccountEditable(tx, projectId);
    const library = await readProxyLibrary(projectId, accountId, tx);
    if (!library) throw new AccountProxyLibraryError('Аккаунт не найден');
    edit(library);
    await tx.update(accounts).set(encodeLibrary(projectId, accountId, library))
      .where(and(eq(accounts.projectId, projectId), eq(accounts.id, accountId)));
    return publicEntries(library);
  });
}

/**
 * Добавляет прокси без смены подключения.
 * @param projectId - Проект.
 * @param accountId - Карточка.
 * @param input - Проверенные параметры.
 * @returns Обновлённый список.
 */
export function addAccountProxy(projectId: number, accountId: number, input: Input) {
  return updateLibrary(projectId, accountId, library => saveEntry(library, input));
}

/**
 * Удаляет только неиспользуемый вариант.
 * @param projectId - Проект.
 * @param accountId - Карточка.
 * @param proxyId - Идентификатор записи.
 * @returns Оставшиеся прокси.
 */
export function removeAccountProxy(projectId: number, accountId: number, proxyId: string) {
  return updateLibrary(projectId, accountId, library => {
    if (library.current?.id === proxyId) throw new AccountProxyLibraryError('Нельзя удалить активный прокси');
    const index = library.saved.findIndex(entry => entry.id === proxyId);
    if (index < 0) throw new AccountProxyLibraryError('Прокси не найден');
    library.saved.splice(index, 1);
  });
}

/**
 * Переключает прокси после успешной проверки внутри транзакции вызывающего кода.
 * @param tx - Транзакция с блокировкой проекта.
 * @param projectId - Проект.
 * @param accountId - Карточка.
 * @param proxyId - Идентификатор нового прокси.
 * @param beforeSwitch - Проверка кандидата и освобождение старого соединения.
 */
export async function activateSavedProxy(tx: Tx, projectId: number, accountId: number, proxyId: string,
  beforeSwitch: (candidate: Input) => Promise<void>): Promise<void> {
  const library = await readProxyLibrary(projectId, accountId, tx);
  if (!library) throw new AccountProxyLibraryError('Аккаунт не найден');
  if (library.current?.id === proxyId) return;
  const next = library.saved.find(entry => entry.id === proxyId);
  if (!next) throw new AccountProxyLibraryError('Прокси не найден');
  await beforeSwitch(next.input);
  chooseEntry(library, next);
  await tx.update(accounts).set(encodeLibrary(projectId, accountId, library))
    .where(and(eq(accounts.projectId, projectId), eq(accounts.id, accountId)));
}
