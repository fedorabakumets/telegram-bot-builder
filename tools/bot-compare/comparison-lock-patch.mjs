/** @fileoverview Восстанавливает блокировку сравнения после смены процесса и истечения ожидания. */

/** Проверяет принадлежность сохранённой блокировки текущему процессу бота. */
export const comparisonGuardCode = `import builtins as _builtins
import time as _clock
import uuid as _uuid

# Идентификатор живёт только в памяти процесса и меняется при перезапуске.
if not hasattr(_builtins, '_tbb_comparison_runtime'):
    _builtins._tbb_comparison_runtime = _uuid.uuid4().hex
_runtime = _builtins._tbb_comparison_runtime
_busy = str(user_data.get('compare_in_progress') or '0') == '1'
_owner = str(user_data.get('compare_runtime_owner') or '')
try:
    _age = _clock.time() - float(user_data.get('compare_started_at') or 0)
except (ValueError, TypeError):
    _age = 1201
# Общая очередь аккаунта ограничена 900 секундами, выполнение — 180.
_valid = _busy and _owner == _runtime and 0 <= _age <= 1200
_ns['compare_guard_busy'] = '1' if _valid else '0'
if _busy and not _valid:
    await set_user_var(user_id, 'compare_in_progress', '0')
    _ns['compare_in_progress'] = '0'
    logging.warning('compare: снята блокировка завершившегося процесса')
await set_user_var(user_id, 'compare_runtime_owner', _runtime)
_ns['compare_runtime_owner'] = _runtime
`;

/**
 * Добавляет восстановление перед тремя существующими проверками занятости.
 * @param data - Актуальный сценарий проекта.
 * @returns Сценарий с защитой всех точек входа в сравнение.
 */
export function patchComparisonLock(data) {
  const next = structuredClone(data);
  for (const sheet of next.sheets) {
    for (const node of [...sheet.nodes]) {
      if (!['bot-cond-in-progress','bot-cond-in-progress-refresh','bot-cond-in-progress-amount'].includes(node.id)) continue;
      if (node.type === 'code') continue;
      const condition = structuredClone(node);
      condition.id += '-checked';
      condition.position.x += 60;
      condition.data.variable = 'compare_guard_busy';
      sheet.nodes.push(condition);
      node.type = 'code';
      node.data = {code:comparisonGuardCode, autoTransitionTo:condition.id, enableAutoTransition:true};
    }
  }
  return next;
}
