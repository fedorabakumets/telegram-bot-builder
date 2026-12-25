/**
 * @fileoverview Единый каталог тестов для CLI и конфигураций Vitest.
 */
import { globSync, readFileSync } from 'node:fs';

/** Папки с тестами, запускаемыми общим сценарием. */
export const roots = { client: 'client', lib: 'lib', users: 'server/routes/users' } as const;
type Project = keyof typeof roots;

/**
 * Определяет среду по импортам и явным самостоятельным проверкам.
 * @param source - Код тестового модуля
 * @returns Среда запуска, включая Vitest с глобальными функциями
 */
export function runner(source: string) {
  const node = /\b(?:from\s*|import\s*\(?\s*|require\s*\(\s*)['"]node:test['"]/.test(source);
  const vitest = /\b(?:from\s*|import\s*\(?\s*|require\s*\(\s*)['"]vitest['"]/.test(source);
  if (node && vitest) throw new Error('В одном файле нельзя смешивать node:test и Vitest');
  if (vitest) return 'vitest';
  if (node || /^function test\s*\(/m.test(source)) return 'node';
  if (/['"]node:assert(?:\/strict)?['"]/.test(source) && !/\b(?:describe|test|it)\s*\(/.test(source)) return 'node';
  return 'vitest';
}

/**
 * Возвращает стабильный список файлов, одинаковый для Windows и Linux.
 * @param project - Область поиска
 * @returns Пути к файлам и их среды запуска
 */
export function discover(project: Project) {
  const pattern = roots[project] + '/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}';
  return globSync(pattern, { exclude: ['**/node_modules/**'] })
    .map(file => file.replaceAll('\\', '/')).sort().map(file => {
      try {
        return { file, engine: runner(readFileSync(file, 'utf8')) };
      } catch (cause) {
        throw new Error('Ошибка определения среды тестов ' + file + ': ' + String(cause));
      }
    });
}

/**
 * Применяет фильтры к путям независимо от операционной системы.
 * @param file - Путь от корня проекта
 * @param args - Параметры командной строки
 * @returns Нужно ли запускать файл
 */
export function matches(file: string, args: string[]) {
  const index = args.indexOf('--pattern');
  const pattern = index < 0 ? args.find(arg => /\.(test|spec)\.[cm]?[jt]sx?$/.test(arg)) : args[index + 1];
  if (pattern && !file.includes(pattern.replaceAll('\\', '/').replace(/^\.\//, ''))) return false;
  if (args.includes('--templates')) return file.startsWith('lib/templates/');
  const integration = /[/.-]integration[/.-]/.test(file);
  if (args.includes('--integration')) return integration;
  if (args.includes('--unit')) return !integration && !file.startsWith('lib/templates/');
  return true;
}

/**
 * Выбирает только файлы Vitest без длинных списков аргументов в Windows.
 * @param project - Имя проекта Vitest
 * @returns Пути без самостоятельных сценариев и проверок node:test
 */
export function vitestFiles(project: Project) {
  const args: string[] = JSON.parse(process.env.BOTCRAFT_TEST_ARGS || '[]');
  return discover(project).filter(({ engine, file }) => engine === 'vitest' && matches(file, args))
    .map(({ file }) => file);
}
