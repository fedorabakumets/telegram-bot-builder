/** @fileoverview Сопоставляет обработку сценариев с переносами Windows и Linux. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { patchShaxtaTimeout } from './shaxta-timeout-patch.mjs';
import { patchFreshComparisonResults } from './fresh-results-patch.mjs';

const source = readFileSync(new URL('./fresh-results.fixture.py', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
for (const patch of [patchFreshComparisonResults, patchShaxtaTimeout]) {
  test(`${patch.name} одинаково обрабатывает CRLF и LF`, () => {
    /** Собираем оба варианта из одного сценария, не полагаясь на настройки Git. */
    const apply = code => patch({ nodes: [
      { id: 'bot-code-all-exchangers', data: { code } },
      { id: 'bot-setv-init', data: { assignments: [] } },
    ] });
    const result = apply(source);
    assert.ok(result.changed.includes('bot-code-all-exchangers'));
    const windows = apply(source.replaceAll('\n', '\r\n'));
    windows.data.nodes[0].data.code = windows.data.nodes[0].data.code.replace(/\r\n/g, '\n');
    assert.deepEqual(windows, result);
    if (patch === patchShaxtaTimeout) assert.match(result.data.nodes[0].data.code, /'shaxta': .*'to': 90/);
  });
}
