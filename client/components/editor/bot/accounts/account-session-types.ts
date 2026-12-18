/** @fileoverview Безопасные метаданные сеансов без ключей и хешей авторизации. */
export interface TelegramSessionDetails {
  /** Непрозрачный идентификатор другого сеанса; у текущего отсутствует. */
  id: string | null;
  /** Признак текущей авторизации конструктора. */
  current: boolean;
  /** Название устройства из ответа Telegram. */
  device: string;
  /** Название приложения. */
  app: string;
  /** Платформа устройства. */
  platform: string;
  /** Местоположение, указанное Telegram в поле страны. */
  country: string;
  /** Дополнительный регион, если он передан. */
  region: string;
  /** Последний известный IP при наличии значения. */
  ip: string | null;
  /** Время создания авторизации. */
  createdAt: string | null;
  /** Время последней активности. */
  lastActiveAt: string | null;
}
export interface TelegramSessionsSnapshot {
  /** Состояние существующего подключения. */
  state: 'active' | 'inactive' | 'unavailable';
  /** Ограниченный список метаданных устройств. */
  sessions: TelegramSessionDetails[];
  /** Полное количество авторизаций по данным Telegram. */
  total: number;
  /** Время получения списка. */
  checkedAt: string | null;
  /** Источник метаданных. */
  source: 'telegram';
}
