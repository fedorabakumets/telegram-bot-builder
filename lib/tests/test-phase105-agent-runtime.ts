/** @fileoverview Фаза 105. Интеграционный запуск сгенерированного агента без внешних подключений. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { it } from 'node:test';
import { agentRoot, generateAgent } from '../../examples/bot-builder-agent/generate';

it('проводит события через Dispatcher с локальными Telegram, OpenRouter и MCP', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agent-run-'));
  try {
    const file = join(dir, 'bot.py');
    generateAgent(file, 101);
    const python = existsSync('.venv/bin/python') ? resolve('.venv/bin/python') : 'python';
    const runner = join(agentRoot, 'tests', 'integration', 'run.py');
    execFileSync(python, ['-X', 'utf8', '-B', runner, file], {
      cwd: dir, timeout: 120000, stdio: 'inherit',
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
