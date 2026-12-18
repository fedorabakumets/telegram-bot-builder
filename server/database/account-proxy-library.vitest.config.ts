/** @fileoverview Изолированные проверки сохранённых прокси без рабочей базы и Telegram. */
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', include: ['server/database/account-proxy-library.test.ts'] },
  resolve: { alias: { '@shared': resolve('shared') } },
});
