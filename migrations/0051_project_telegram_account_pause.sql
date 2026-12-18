/** @fileoverview Пауза проектного Telegram-аккаунта без удаления сессии и привязок. */
ALTER TABLE project_telegram_accounts
  ADD COLUMN IF NOT EXISTS paused boolean NOT NULL DEFAULT false;
