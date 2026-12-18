"""@fileoverview Сведения о подключении без реквизитов и персональных данных."""
_access = {"ok": "доступ привязан", "manual": "не подключён, используйте /token",
           "unavailable": "временно недоступен", "revoked": "отключён, включите во вкладке «Агент»"}
_s["answer"] = "\n".join((
    "Конструктор — " + _access.get(_s.get("auth_status"), "не подключён"),
    "Проект — " + str(_s.get("project_id") or "не выбран"),
    "Модель — " + (_s.get("model") or "не выбрана"),
    "Сообщений в памяти — " + str(len(_s.get("history", []))),
    "Активных серверов — " + str(sum(bool(v.get("enabled", True)) for v in _s.get("servers", []))),
))
