/** @fileoverview Проверка сохранения всех форматов и режимов после выделения ленивого генератора. */
import { beforeEach, expect, it, vi } from 'vitest';
import type { BotData } from '@shared/schema';
import { generateCodeContent } from './generate-code-content';
import type { CodeGenerationInput } from './code-generation-input';

const generator = vi.hoisted(() => ({ python: vi.fn(), requirements: vi.fn(), readme: vi.fn(), dockerfile: vi.fn(), env: vi.fn() }));
vi.mock('@lib/bot-generator', () => ({
  generatePythonCode: generator.python, generateRequirementsTxt: generator.requirements,
  generateReadme: generator.readme, generateDockerfile: generator.dockerfile, generateEnvFile: generator.env,
}));
const request = vi.hoisted(() => vi.fn());
vi.mock('@/queryClient', () => ({ apiRequest: request }));

/**
 * Создаёт воспроизводимый снимок входов генерации.
 * @returns Настройки проекта и пользовательского окружения.
 */
function input(): CodeGenerationInput {
  return { botData: { nodes: [] } as unknown as BotData, projectName: 'Мой бот', projectId: 12, mode: 'server',
    userDatabaseEnabled: true, defaultToken: 'token', defaultAdminIds: '1,2', customEnvVars: [{ key: 'SHOP', value: 'test' }] };
}
beforeEach(() => {
  vi.clearAllMocks();
  request.mockResolvedValue({ code: 'Серверный Python' });
  generator.python.mockReturnValue('Локальный Python');
  generator.requirements.mockReturnValue('requirements');
  generator.readme.mockReturnValue('readme');
  generator.dockerfile.mockReturnValue('dockerfile');
  generator.env.mockReturnValue('env');
});

it('сериализует JSON напрямую, не вызывая Python-генератор или API', async () => {
  const source = input();
  expect(await generateCodeContent(source, 'json')).toBe(JSON.stringify(source.botData, null, 2));
  expect(request).not.toHaveBeenCalled();
  expect(generator.python).not.toHaveBeenCalled();
});
it('сохраняет контракт серверной генерации', async () => {
  expect(await generateCodeContent(input(), 'python')).toBe('Серверный Python');
  expect(request).toHaveBeenCalledWith('POST', '/api/projects/12/generate', { userDatabaseEnabled: true, enableLogging: false });
});
it('передаёт все листы локальному генератору Python', async () => {
  const source = { ...input(), mode: 'client' as const, botData: { sheets: [{ nodes: [{ id: 'first' }] }, { nodes: [{ id: 'second' }] }] } as unknown as BotData };
  expect(await generateCodeContent(source, 'python')).toBe('Локальный Python');
  expect(generator.python).toHaveBeenCalledWith({ nodes: [{ id: 'first' }, { id: 'second' }] }, expect.objectContaining({
    botName: 'Мой бот', userDatabaseEnabled: true, projectId: 12,
  }));
});
it.each(['requirements', 'readme', 'dockerfile', 'env'] as const)('сохраняет формат %s', async format => {
  expect(await generateCodeContent(input(), format)).toBe(format);
});
it('сохраняет данные README и пользовательские переменные окружения', async () => {
  const source = input();
  await generateCodeContent(source, 'readme');
  await generateCodeContent(source, 'env');
  expect(generator.readme).toHaveBeenCalledWith(source.botData, 'Мой бот', 12, undefined, 'мой_бот');
  expect(generator.env).toHaveBeenCalledWith('token', '1,2', 12, 'WARNING', 'redis://localhost:6379', null, null,
    false, false, 0, [{ key: 'SHOP', value: 'test' }]);
});
