/** @fileoverview Изолированная проверка паузы и возобновления без подключения к рабочей базе и Telegram. */
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', include: ['server/database/set-telegram-account-paused.test.ts'] },
  resolve: { alias: { '@shared': resolve('shared') } },
});
