"""@fileoverview Одинаковая очистка переменных в работающем боте и в снимке при пробуждении."""


def _deletion_object(value):
    """Распознаёт словарь и его сериализованную версию без изменения обычного текста."""
    if isinstance(value, dict):
        return value
    if isinstance(value, str) and value.lstrip().startswith("{"):
        import json
        try:
            parsed = json.loads(value)
            if isinstance(parsed, dict):
                return parsed
        except (ValueError, RecursionError):
            pass
    return None


def _delete_user_key(values, key):
    """Удаляет ключ и его дубли в объекте и плоских полях, оставляя независимые имена."""
    import json
    removed = _deletion_object(values.pop(key, None))
    if removed is not None:
        prefix = key + "."
        for name in list(values):
            if isinstance(name, str) and name.startswith(prefix):
                child = removed
                for field in name[len(prefix):].split("."):
                    if not isinstance(child, dict) or field not in child:
                        break
                    child = child[field]
                else:
                    if child == values[name]:
                        values.pop(name)
    # При следующей подстановке родительский объект снова разворачивается в плоские ключи.
    parts = key.split(".")
    for size in range(1, len(parts)):
        parent = ".".join(parts[:size])
        if parent in ("__fsm_state__", "__fsm_data__"):
            continue
        obj = _deletion_object(values.get(parent))
        node = obj
        for field in parts[size:-1]:
            if not isinstance(node, dict):
                break
            node = node.get(field)
        if isinstance(node, dict) and parts[-1] in node:
            del node[parts[-1]]
            if isinstance(values[parent], str):
                values[parent] = json.dumps(obj, ensure_ascii=False)


def _apply_variable_deletion(user_data, user_id, key, deleted_keys=()):
    """Сбрасывает карточку либо отдельные ответы. Нулевой пользователь хранит общие переменные."""
    import json
    if user_id == "*" and key is False:
        for uid in list(user_data):
            if isinstance(uid, int) and uid > 0:
                user_data.pop(uid)
        return
    uid = int(user_id)
    if uid <= 0 or uid not in user_data:
        return
    if key is False:
        user_data.pop(uid)
        return
    values = user_data[uid]
    if not isinstance(values, dict):
        return
    reserved = ("__fsm_state__", "__fsm_data__")
    if key in reserved:
        return
    raw = values.get("__fsm_data__")
    fsm = _deletion_object(raw)
    if key is None:
        names = [name for name in values if name not in reserved]
        for name in names:
            values.pop(name)
            if fsm is not None:
                fsm.pop(name, None)
    else:
        _delete_user_key(values, key)
        if fsm is not None:
            _delete_user_key(fsm, key)
    # В памяти могут остаться только плоские дубли, удалённые вместе с объектом в БД.
    for name in deleted_keys:
        if name not in reserved:
            values.pop(name, None)
            if fsm is not None:
                fsm.pop(name, None)
    if isinstance(raw, str) and fsm is not None:
        values["__fsm_data__"] = json.dumps(fsm, ensure_ascii=False)
