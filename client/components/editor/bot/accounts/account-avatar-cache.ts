/** @fileoverview Кеш фотографий аккаунтов в пределах вкладки без сохранения ключей и телефонов. */
const prefix = 'telegram-account-avatar:';
const lifetime = 24 * 60 * 60 * 1000;

/**
 * Читает фотографию выбранного владельца, проекта и аккаунта.
 * @param key - Составной ключ области доступа.
 * @returns Адрес фотографии либо отсутствие действующего кеша.
 */
export function readAccountAvatar(key: string): string | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem(prefix + key) || 'null');
    if (value && typeof value.avatar === 'string' && value.avatar.length <= 350000
      && /^[A-Za-z0-9+/=]+$/.test(value.avatar) && value.expires > Date.now()) {
      return `data:image/jpeg;base64,${value.avatar}`;
    }
    sessionStorage.removeItem(prefix + key);
  } catch { /* Недоступное хранилище не мешает показывать профиль. */ }
  return undefined;
}

/**
 * Сохраняет только фотографию либо удаляет её при явном отсутствии фото.
 * @param key - Составной ключ области доступа.
 * @param avatar - Фотография, отсутствие фотографии или отсутствие обновления.
 */
export function saveAccountAvatar(key: string, avatar?: string | null): void {
  if (avatar === undefined) return;
  try {
    if (avatar) sessionStorage.setItem(prefix + key, JSON.stringify({ avatar, expires: Date.now() + lifetime }));
    else sessionStorage.removeItem(prefix + key);
  } catch { /* Переполненное хранилище не прерывает обновление профиля. */ }
}
