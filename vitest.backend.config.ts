/** @fileoverview Изолированная конфигурация серверных тестов без браузерных заглушек. */
import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  resolve: { alias: { '@shared': resolve('shared'), '@lib': resolve('lib'), '@': resolve('client') } },
  test: {
    environment: 'node',
    maxWorkers: 2,
    include: ['{server,shared,tools,frontend,scripts}/**/*.{test,spec}.{ts,tsx,js,mjs}'],
  },
});
