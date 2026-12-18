"""@fileoverview Параллельное чтение с сохранением порядка ответов для OpenRouter."""
import asyncio


async def _read(_call):
    """Выполняет один разрешённый запрос с изолированными аргументами и ответом."""
    if _s.get("cancelled"):
        raise InterruptedError()
    if _call["function"]["name"] in ("web_search", "fetch_url") and _call["function"]["name"] not in _s.get("mcp_bindings", {}):
        try:
            return await asyncio.wait_for(_web_call(_call), 115)
        except Exception:
            return "Поиск или загрузка страницы недоступны."
    _local = dict(_s, tool_call=_call, mcp_confirming=False, answer="", tool_result="")
    _local.pop("mcp_approval", None)
    return await _read_mcp(_local)


_batch = _a.pop("batch")
_s.setdefault("mcp_sessions", {})
_s.setdefault("mcp_catalog", {})
if _s.get("status_id"):
    try:
        _labels = [_progress(dict(_s, tool_call=_item)) for _item in _batch]
        await asyncio.wait_for(bot.edit_message_text(chat_id=_s["chat_id"], message_id=_s["status_id"],
                               text="\n".join(_labels), reply_markup=_stop, parse_mode=None), 8)
    except Exception:
        pass
_tasks = [_read(_item) for _item in _batch]
_group = asyncio.gather(*_tasks, return_exceptions=True)
_s["web_task"] = _group
try:
    _results = await asyncio.wait_for(_group, 155)
    if _s.get("cancelled") or any(isinstance(_r, BaseException) for _r in _results):
        raise InterruptedError()
    _a["batch_results"] = list(zip(_batch, _results))
    ai_status = "collected"
except (asyncio.CancelledError, asyncio.TimeoutError, InterruptedError) as _error:
    if isinstance(_error, asyncio.CancelledError) and not _s.get("cancelled"):
        raise
    _s.pop("ai", None)
    _s["answer"] = "Задача остановлена." if _s.get("cancelled") else "Ошибка чтения MCP. Следующие действия не запускались."
    ai_status = "error"
finally:
    _s.pop("web_task", None)
