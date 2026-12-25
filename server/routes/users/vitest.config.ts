/** @fileoverview Узкая проверка счётчиков страницы пользователей без запуска приложения. */
import { vitestFiles } from '../../../scripts/test-suites';
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { environment: 'node', include: vitestFiles('users') } });
