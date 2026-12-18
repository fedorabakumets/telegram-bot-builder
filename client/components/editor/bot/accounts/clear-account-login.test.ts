/** @fileoverview Изоляция черновиков Telegram при удалении одной карточки. */
import { afterEach, expect, it } from 'vitest';
import { clearAccountLogin } from './clear-account-login';

afterEach(() => sessionStorage.clear());

it('удаляет этапы и ссылки на выбранную карточку только в своём проекте', () => {
  const removed = ['telegram-login-stage:/test/4', 'userbot:1:2', 'telegram-login-stage:userbot:1:2', 'telegram-login:1:2:7'];
  const kept = ['userbot:1:3', 'telegram-login:1:20:7', 'telegram-login:2:2:7', 'telegram-login-stage:/test/44'];
  for (const key of [...removed, ...kept]) sessionStorage.setItem(key, '4');
  sessionStorage.setItem('telegram-login:1:2:9', '44');
  clearAccountLogin('1:2:', '/test/4', '4');
  for (const key of removed) expect(sessionStorage.getItem(key)).toBeNull();
  for (const key of kept) expect(sessionStorage.getItem(key)).toBe('4');
  expect(sessionStorage.getItem('telegram-login:1:2:9')).toBe('44');
});
