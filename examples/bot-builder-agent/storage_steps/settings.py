"""@fileoverview Персональные границы запросов к модели."""
import os as _os
_values = _s.setdefault("settings", {})
_options = {"temperature": (float, 0, 2, "AI_TEMPERATURE", "0.2"),
            "max_tokens": (int, 1, 128000, "AI_MAX_TOKENS", "4000"),
            "max_rounds": (int, 1, 100, "AGENT_MAX_ROUNDS", "16")}
_args = _s.get("text", "").split()[1:]
if not _args:
    _s["answer"] = "Настройки модели\n" + "\n".join(k + " = " + str(_values.get(k, _os.getenv(v[3], v[4])))
        for k, v in _options.items()) + "\nИзменить параметр — /settings temperature 0.3\nСменить модель — /model"
else:
    try:
        _name, _raw = _args
        _parse, _min, _max, _, _default = _options[_name]
        _v = _parse(_raw)
        if not _min <= _v <= _max:
            raise ValueError()
        _values[_name] = _v
        _s["answer"] = "Настройка сохранена."
    except (ValueError, KeyError):
        _s["answer"] = "Укажите /settings и параметр со значением. temperature 0–2, max_tokens 1–128000, max_rounds 1–100."
