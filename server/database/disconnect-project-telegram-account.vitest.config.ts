/** @fileoverview Изолированная проверка отзыва подключения без рабочей базы и Telegram. */
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', include: ['server/database/disconnect-project-telegram-account.test.ts'] },
  resolve: { alias: { '@shared': resolve('shared') } },
});
