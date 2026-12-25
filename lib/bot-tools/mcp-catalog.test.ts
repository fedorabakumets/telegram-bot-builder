/** @fileoverview Проверка дрейфа сгенерированных контрактов относительно реальных регистраций SDK. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readMcpDefinitions } from '../../tools/mcp-catalog/read-definitions';

describe('Сгенерированная документация MCP', () => {
  it('содержит актуальные схемы и одинаковые карточки для документации и runtime', async () => {
    const current = await readMcpDefinitions(true);
    const saved = JSON.parse(await readFile(join(process.cwd(), 'docs/mcp/action-catalog.json'), 'utf8'));
    expect(saved.actions.map((action: { id: string }) => action.id)).toEqual(current.map(action => action.id));
    /** Порядок уже проверен. Читаем независимые пары карточек параллельно небольшими группами. */
    for (let offset = 0; offset < current.length; offset += 16) {
      await Promise.all(current.slice(offset, offset + 16).map(async (action, index) => {
        const stored = saved.actions[offset + index];
        expect(stored.inputSchema).toEqual(JSON.parse(JSON.stringify(action.inputSchema)));
        expect(stored.outputSchema).toEqual(JSON.parse(JSON.stringify(action.outputSchema)));
        expect(stored.policy).toEqual(action.policy);
        const [docs, runtime] = await Promise.all(['docs/mcp/tools', 'lib/generated/mcp-docs/tools']
          .map(directory => readFile(join(process.cwd(), directory, `${action.id}.md`), 'utf8')));
        expect(runtime).toBe(docs);
        expect(docs).toContain('## Параметры');
      }));
    }
  });
});
