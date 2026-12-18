/** @fileoverview Преобразование зашифрованного списка прокси и совместимость со старой записью аккаунта. */
import { randomUUID } from 'node:crypto';
import type { ProjectTelegramAccountProxy, ProjectTelegramAccountProxyInput as Input } from '@shared/project-telegram-accounts';
import { openProjectTelegramSecret, sealProjectTelegramSecret } from './project-telegram-account-secrets';

/** Ожидаемая ошибка управления списком, которую можно показать владельцу. */
export class AccountProxyLibraryError extends Error {}

/** Один прокси внутри зашифрованного списка. */
interface Entry {
  /** Идентификатор записи внутри аккаунта. */
  id: string;
  /** Параметры соединения с реквизитами. */
  input: Input;
}

/** В старом формате присутствуют только логин и пароль выбранного прокси. */
interface Credentials extends Pick<Input, 'username' | 'password'> {
  /** Идентификатор текущего прокси после первой записи списка. */
  activeId?: string;
  /** Остальные сохранённые прокси. */
  saved?: Entry[];
}

/** Список в памяти сервера в рамках одной транзакции. */
export interface ProxyLibrary {
  /** Используемая конфигурация или прямое соединение. */
  current: Entry | null;
  /** Доступные альтернативы. */
  saved: Entry[];
}

/**
 * Читает список без изменения существующего подключения.
 * @param projectId - Проект.
 * @param accountId - Карточка.
 * @param proxy - Открытые параметры текущего прокси.
 * @param ciphertext - Шифротекст реквизитов и остальных вариантов.
 * @returns Параметры для обработки на сервере.
 */
export function decodeLibrary(projectId: number, accountId: number, proxy: ProjectTelegramAccountProxy | null,
  ciphertext: string | null): ProxyLibrary {
  const { activeId, username, password, saved = [] } =
    openProjectTelegramSecret<Credentials>(projectId, accountId, 'proxy', ciphertext) ?? {};
  const current = proxy ? { id: activeId ?? 'legacy', input: {
    type: proxy.type, host: proxy.host, port: proxy.port, username, password,
  } } : null;
  return { current, saved };
}

/**
 * Отбирает поля для открытой колонки и ответа клиенту.
 * @param input - Конфигурация прокси.
 * @returns Публичные параметры.
 */
export function proxyMetadata({ type, host, port, username, password }: Input): ProjectTelegramAccountProxy {
  return { type, host, port, hasPassword: !!(username || password) };
}

/**
 * Готовит атомарное обновление двух колонок.
 * @param projectId - Проект.
 * @param accountId - Карточка.
 * @param library - Новое состояние списка.
 * @returns Поля для записи без открытых реквизитов.
 */
export function encodeLibrary(projectId: number, accountId: number, { current, saved }: ProxyLibrary) {
  const proxy = current ? proxyMetadata(current.input) : null;
  const proxySecret = current || saved.length ? sealProjectTelegramSecret<Credentials>(projectId, accountId, 'proxy', {
    username: current?.input.username, password: current?.input.password, activeId: current?.id, saved,
  }) : null;
  return { proxy, proxySecret, updatedAt: new Date() };
}

/**
 * Добавляет новую конфигурацию или находит совпадающую при повторном входе.
 * @param library - Текущие записи.
 * @param input - Проверенные настройки.
 * @param reuse - Разрешить повторное использование записи.
 * @returns Запись со стабильным идентификатором.
 */
export function saveEntry(library: ProxyLibrary, input: Input, reuse = false): Entry {
  const entries = library.current ? [library.current, ...library.saved] : library.saved;
  const match = entries.find(({ input: item }) => item.host === input.host && item.port === input.port &&
    item.type === input.type && item.username === input.username && item.password === input.password);
  if (match && reuse) return match;
  if (match) throw new AccountProxyLibraryError('Этот прокси уже сохранён');
  if (entries.length >= 20) throw new AccountProxyLibraryError('Для аккаунта можно сохранить до 20 прокси');
  const entry = { id: randomUUID(), input };
  library.saved.push(entry);
  return entry;
}

/**
 * Меняет выбранную запись, оставляя предыдущую доступной для возврата.
 * @param library - Список аккаунта.
 * @param next - Выбранный прокси или прямое соединение.
 */
export function chooseEntry(library: ProxyLibrary, next: Entry | null) {
  if (library.current === next) return;
  library.saved = library.saved.filter(entry => entry !== next);
  if (library.current) library.saved.push(library.current);
  library.current = next;
}
