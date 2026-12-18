"""@fileoverview Персональный выбор модели OpenRouter."""
import re as _re
import os as _os
_model = _s.get("text", "").strip()
if _model.startswith("/"):
    _model = _model.partition(" ")[2].strip()
if not _model:
    _s["pending"] = "auth:model"
    _s["answer"] = "Сейчас выбрана " + (_s.get("model") or "модель по умолчанию") + ". Пришлите имя в формате provider/model или /cancel."
elif _model == "default":
    _s["model"] = _os.getenv("AI_MODEL", "")
    _s["answer"] = "Модель сброшена к настройкам бота."
elif len(_model) <= 160 and _re.fullmatch(r"[a-zA-Z0-9._-]+/[a-zA-Z0-9._:-]+", _model):
    _s["model"] = _model
    _s["answer"] = "Модель сохранена."
else:
    _s["answer"] = "Ожидается /model provider/model или /model default."
