"""@fileoverview Разбор структурированных ответов и подтверждения записи без повторного запуска."""


def _result():
    import json
    import re
    import base64

    response = _s.pop("mcp_response", {}) or {}
    error = _s.get("mcp_error", "")
    structured = response.get("structuredContent")
    chunks = []
    for item in response.get("content", []):
        kind = item.get("type")
        if kind == "text":
            chunks.append(item.get("text", ""))
        elif kind in ("image", "audio"):
            size = len(base64.b64decode(item.get("data", "")))
            chunks.append(f"[{kind} {item.get('mimeType', '')}, {size} байт]")
        elif kind in ("resource", "resource_link"):
            obj = item.get("resource", item)
            chunks.append(f"[ресурс {obj.get('name', '')} {obj.get('uri', '')}] " + obj.get("text", ""))
        else:
            chunks.append(json.dumps(item, ensure_ascii=False))
    text = "\n".join(chunks)
    if structured is None:
        try:
            structured = json.loads(text)
        except ValueError:
            structured = text
    if response.get("isError"):
        error = text or "Ошибка инструмента MCP"
    envelope = structured if isinstance(structured, dict) else {}
    execution = envelope.get("execution") or (response.get("_meta") or {}).get("botcraft") or {}
    if _s["mcp_job"] == "projects":
        _s.update(project_error=error, project_execution=execution, project_result=envelope.get("data", structured))
        return
    persistence = execution.get("persistence") or envelope.get("persistence") or {}
    outcome = execution.get("outcome")
    if not outcome and execution.get("effect") in ("write", "external"):
        outcome = "unverified"
    status = ""
    if error and not response.get("isError"):
        _s["mcp_stop"] = error + " Задача остановлена. Проверьте состояние перед повтором."
    elif outcome:
        if outcome == "saved" and persistence.get("confirmed") is True and not error:
            status = "Сохранение подтверждено сервером."
        elif outcome == "prepared":
            status = "Данные подготовлены, но не сохранены."
        elif outcome == "pending":
            status = "Задание принято, завершение не подтверждено. Не повторяй запуск."
            if _s.get("mcp_action"):
                _s.setdefault("mcp_waiting", set()).add(_s["mcp_action"])
            if execution.get("pollAction"):
                status += " Проверяй состояние через " + str(execution["pollAction"])
            if _s.get("mcp_poll_result"):
                status += "\nПроверка состояния: " + json.dumps(_s["mcp_poll_result"], ensure_ascii=False)
        elif outcome in ("unknown", "partial", "unverified", "saved") and not error:
            status = "Сохранение не подтверждено." if outcome != "partial" else "Изменения применены лишь частично."
            _s["mcp_stop"] = status + " Задача остановлена. Проверьте состояние перед повтором."
        elif outcome not in ("read", "file_result"):
            status = "Сохранение не подтверждено. Проверь состояние, не повторяй операцию."
    if status and execution.get("runtimeApply") == "separate":
        status += " Применение изменений работающим ботом требует отдельной проверки."
    if isinstance(envelope.get("data"), dict):
        validation = envelope["data"].get("validation")
        if isinstance(validation, dict) and (validation.get("valid") is False or validation.get("errors")):
            status += " Проверка проекта выявила ошибки. Проверь validation."
    raw = json.dumps(structured, ensure_ascii=False) if isinstance(structured, (dict, list)) else str(structured)
    body = "\n".join(filter(None, [error, status, raw, text if text not in (error, raw) else ""]))
    _s["tool_result"] = _redact(body) or "Инструмент вернул пустой результат."


_s.pop("mcp_stop", None)
try:
    _result()
except Exception:
    if _s["mcp_job"] == "projects":
        _s.update(project_result=None, project_error="Некорректный ответ MCP", project_execution={})
    else:
        _s["mcp_stop"] = "Некорректный ответ MCP. Проверьте состояние перед повтором."

mcpjob = _s["mcp_job"]
if _s.get("mcp_stop"):
    mcpjob = "stop"
    _s["answer"] = _redact(_s.pop("mcp_stop"))
    _s.pop("ai", None)
    _s.pop("mcp_approval", None)
