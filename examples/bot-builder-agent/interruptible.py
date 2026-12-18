"""@fileoverview Прерывание сетевого этапа по сигналу нативной кнопки текущей задачи."""
from textwrap import dedent, indent


def interruptible(source, result, stopped="error"):
    """Оборачивает сетевой вызов в ожидаемую задачу с обязательной очисткой при отмене."""
    return '''
import asyncio as _aio
_s = dp.workflow_data.setdefault("agent_sessions", {}).setdefault(user_id, {})
async def _network():
''' + indent(dedent(source).strip(), "    ") + f'''
    return {result}

# Триггер кнопки записывает идентификатор до перехода к следующему узлу.
def _stop_requested():
    _key = _s.get("stop_key")
    if not (_s.get("busy") and _key):
        return False
    _data = globals().get("all_user_data", {{}}).get(user_id, {{}})
    return _s.get("cancelled") or _data.get("agent_stop_id") == _key or _data.get("callback_data") == "run:stop:" + _key

_pending = None
try:
    if not _stop_requested():
        _pending = _aio.create_task(_network())
        while not _pending.done() and not _stop_requested():
            await _aio.wait([_pending], timeout=0.1)
    if _stop_requested():
        _s["cancelled"] = True
        {result} = "{stopped}"
    else:
        {result} = await _pending
finally:
    if _pending is not None:
        if not _pending.done():
            _pending.cancel()
        await _aio.gather(_pending, return_exceptions=True)
    if _s.get("cancelled"):
        for _field in ("mcp_request", "mcp_response", "mcp_approval", "tool_call", "tool_result", "ai"):
            _s.pop(_field, None)
        _s["answer"] = "Задача остановлена."
'''
