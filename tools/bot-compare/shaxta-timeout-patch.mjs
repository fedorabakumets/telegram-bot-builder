/** @fileoverview Учитывает задержанный старт Shaxta без повторной отправки команд и старых цен. */

/**
 * Расширяет окно текущего диалога Shaxta и делает причину таймаута явной.
 * @param data - Актуальные данные проекта.
 * @returns Копия сценария и идентификаторы изменённых нод.
 */
export function patchShaxtaTimeout(data) {
  const next = structuredClone(data);
  const nodes = next.sheets?.flatMap(sheet => sheet.nodes ?? []) ?? next.nodes ?? [];
  const node = nodes.find(item => item.id === 'bot-code-all-exchangers');
  if (!node?.data?.code) throw new Error('Не найдена нода опроса обменников');
  /** Возврат каретки после запятой не должен мешать установке таймаута. */
  const source = node.data.code;
  const config = source.match(/^[ \t]*'shaxta':[^\r\n]*$/m)?.[0];
  if (!config) throw new Error('Не найдена конфигурация Shaxta');
  const updated = /'to':\s*\d+/.test(config)
    ? config.replace(/'to':\s*\d+/, "'to': 90")
    : config.replace(/}\s*,?$/, ", 'to': 90},");
  let code = source.replace(config, updated);
  const anchor = "    logging.info(f'compare {_k}: timeout {sorted(_dn)}')";
  if (!code.includes(anchor)) throw new Error('Не найдена обработка таймаута диалога');
  if (!code.includes("_ns['shaxta_skip_reason'] = '⚠️ обменник не ответил вовремя'")) {
    code = code.replace(anchor, anchor + "\n    if _k == 'shaxta':\n        _ns['shaxta_skip_reason'] = '⚠️ обменник не ответил вовремя'");
  }
  node.data.code = code;
  return { data: next, changed: code === source ? [] : [node.id] };
}
