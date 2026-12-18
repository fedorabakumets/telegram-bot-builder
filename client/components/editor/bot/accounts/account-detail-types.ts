/** @fileoverview Свойства и профиль карточки аккаунта проекта. */
import type { ProjectTelegramAccount } from '@shared/project-telegram-accounts';
import type { MockAccountBot, MockAccountProxy, MockSessionKind, MockTelegramAccount } from './mock-account-types';

/** Данные профиля для текущей открытой карточки. */
export interface LiveProfile {
  /** Идентификатор пользователя Telegram. */
  id?: string;
  /** Полный номер аккаунта. */
  phone?: string | null;
  /** Имя из Telegram. */
  firstName?: string | null;
  /** Фамилия из Telegram. */
  lastName?: string | null;
  /** Имя пользователя из Telegram. */
  username?: string | null;
  /** Аватар JPEG в Base64. */
  avatar?: string | null;
}

/** Настройки и действия панели аккаунта. */
export interface AccountDetailPanelProps {
  /** Аккаунт, открытый для настройки. */
  account: MockTelegramAccount;
  /** Боты, доступные в текущем проекте. */
  bots: readonly MockAccountBot[];
  /** Устанавливает состояние привязки одного бота. */
  onToggleBot: (botId: string, selected: boolean) => void;
  /** Запоминает выбранный формат демонстрационной сессии. */
  onSessionImport: (kind: MockSessionKind) => void;
  /** Обновляет параметры демонстрационного прокси. */
  onProxyChange: (proxy: MockAccountProxy) => void;
  /** Закрывает панель. */
  onClose: () => void;
  /** Использует доступный заголовок модальной панели на узком экране. */
  compact?: boolean;
  /** Рабочая карточка проекта, если включено реальное подключение. */
  liveAccount?: ProjectTelegramAccount | null;
  /** Пользователь может менять настройки. */
  canManage?: boolean;
  /** Изменения привязок сохраняются. */
  busy?: boolean;
  /** Путь API рабочей карточки. */
  url?: string;
  /** Перечитывает данные после успешного изменения. */
  onSaved?: () => void;
  /** Сбрасывает сведения профиля и этапы входа после отключения или удаления. */
  onRemoved?: () => void;
  /** Актуальный профиль, общий с плиткой на холсте. */
  profile?: LiveProfile;
  /** Область кеша номера: владелец, проект и аккаунт. */
  phoneScope?: string;
  /** Передаёт обновлённый профиль рабочей области. */
  onProfileLoaded: (profile: LiveProfile) => void;
}
