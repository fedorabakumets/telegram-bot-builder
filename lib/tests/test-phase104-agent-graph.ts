/** @fileoverview Фаза 104. Схема, импорт, достижимость, генерация и компиляция визуального агента. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it } from 'node:test';
import { generateAgent, readAgentProject } from '../../examples/bot-builder-agent/generate';
import { botDataWithSheetsSchema } from '../../shared/schema/tables/bot-sheets';

it('проверяет все листы, ссылки и достижимость от событий после повторного импорта', () => {
  const input = readAgentProject();
  const exported = botDataWithSheetsSchema.parse(input);
  const graph = botDataWithSheetsSchema.parse(JSON.parse(JSON.stringify(exported)));
  assert.deepEqual(graph, exported);
  assert.equal(graph.version, 2);
  const ids = new Set(graph.sheets.map(sheet => sheet.id));
  assert.equal(ids.size, graph.sheets.length);
  assert.ok(graph.activeSheetId && ids.has(graph.activeSheetId));
  const owner = new Map<string, string>();
  const edges = new Map<string, Set<string>>();
  const roots = new Set<string>();
  const commands = new Set<string>();
  for (const sheet of graph.sheets) {
    assert.ok(sheet.nodes.length && sheet.id && sheet.name.trim(), sheet.id);
    for (const node of sheet.nodes) {
      assert.ok(node.id && !owner.has(node.id), node.id);
      owner.set(node.id, sheet.id);
      const data = node.data;
      if (node.type.endsWith('_trigger') || node.type === 'start') roots.add(node.id);
      if (node.type === 'command_trigger') {
        const cmd = data.command || '';
        assert.match(cmd, /^\/[a-z0-9_]{1,32}$/);
        assert.ok(!commands.has(cmd), cmd);
        commands.add(cmd);
      }
      const next = new Set<string>();
      for (const key of ['autoTransitionTo', 'keyboardNodeId', 'afterLoopTo', 'httpRequestErrorTarget',
        'inputTargetNodeId', 'inputTarget', 'errorTarget']) {
        const value = (data as Record<string, unknown>)[key];
        if (typeof value === 'string' && value) next.add(value);
      }
      for (const branch of data.branches || []) if (branch.target) next.add(branch.target);
      for (const button of data.buttons || []) if (button.action === 'goto' && button.target) next.add(button.target);
      edges.set(node.id, next);
    }
  }
  for (const cmd of ['start', 'help', 'token', 'status', 'projects', 'bots', 'reset', 'logout', 'servers', 'cancel']) {
    assert.ok(commands.has('/' + cmd), cmd);
  }
  let cross = 0;
  for (const [source, targets] of edges) for (const target of targets) {
    assert.ok(owner.has(target), source + ' → ' + target);
    if (owner.get(source) !== owner.get(target)) cross++;
  }
  assert.ok(cross > 0);
  for (const key of roots) for (const child of edges.get(key) || []) roots.add(child);
  const lost = graph.sheets.flatMap(sheet => sheet.nodes.filter(n => n.type !== 'comment' && !roots.has(n.id)));
  assert.deepEqual(lost.map(node => node.id), []);
});

it('компилирует полный бот и тела всех узлов кода, включая переходы между листами', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agent-compile-'));
  try {
    const file = join(dir, 'bot.py');
    const python = existsSync('.venv/bin/python') ? '.venv/bin/python' : 'python';
    const code = generateAgent(file, 101);
    execFileSync(python, ['-X', 'utf8', '-m', 'py_compile', file]);
    const nodes = readAgentProject().sheets.flatMap(sheet => sheet.nodes);
    const scripts = nodes.filter(n => n.type === 'code');
    assert.ok(scripts.length > 0);
    for (const node of nodes) {
      if (node.type === 'comment') continue;
      let handler = 'handle_callback_' + node.id;
      if (node.type === 'command_trigger') {
        handler = node.data.command === '/start' ? 'start_command_handler' : 'command_trigger_' + node.id + '_handler';
      } else if (node.type === 'callback_trigger') handler = 'callback_trigger_' + node.id + '_handler';
      else if (node.type === 'incoming_message_trigger') handler = 'incoming_message_trigger_' + node.id + '_middleware';
      assert.ok(code.includes('async def ' + handler + '('), handler);
    }
    execFileSync(python, ['-X', 'utf8', '-c', [
      'import sys, json, textwrap',
      'for node_id, script in json.load(sys.stdin):',
      '    compile("async def node():\\n" + textwrap.indent(script, "    "), node_id, "exec")',
    ].join('\n')], { input: JSON.stringify(scripts.map(n => [n.id, n.data.code])) });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
