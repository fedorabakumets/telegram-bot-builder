/** @fileoverview Адресная конфигурация проверок жизненного цикла и авторизации терминального WebSocket. */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', include: ['server/terminal/terminal-lifecycle.test.ts', 'server/analytics/terminal-access.test.ts'] },
});
