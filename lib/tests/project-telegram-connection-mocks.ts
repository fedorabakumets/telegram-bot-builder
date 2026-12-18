/** @fileoverview Изоляция дополнительных маршрутов аккаунта от БД в тестах Python-брокера. */
import { vi } from 'vitest';

/** Настройки приложения из БД недоступны на автономном стенде. */
vi.mock('../../server/services/app-settings.service', () => ({}));

/** У стенда нет доступа к реальным сессиям и прав на управление аккаунтами. */
vi.mock('../../server/database/read-own-telegram-field', () => ({ readOwnTelegramField: vi.fn() }));
vi.mock('../../server/database/can-manage-telegram-account', () => ({
  canManageTelegramAccount: vi.fn(async () => false),
}));
/** Синтетический профиль не должен записывать телефон в базу. */
vi.mock('../../server/database/save-telegram-profile-phone', () => ({ saveTelegramProfilePhone: vi.fn() }));
