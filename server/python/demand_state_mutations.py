"""@fileoverview Применение точечных удалений к состоянию перед запуском и записью."""

import json

from demand_state_codec import StateSerializationError
from demand_variable_deletion import _apply_variable_deletion


# Возвращает неприменённые команды вместо записи, если изменились поле или версия.
# При обычном ACK без удалений достаточно одной проверки размера хеша.
WRITE_SNAPSHOT = """
if KEYS[9] and redis.call('GET', KEYS[9]) ~= ARGV[3] then return -1 end
if ARGV[4] ~= '' and (redis.call('GET', KEYS[7]) or '') ~= ARGV[4] then return -2 end
if redis.call('HLEN', KEYS[8]) ~= (#ARGV - 4) / 2 then
    return redis.call('HGETALL', KEYS[8])
end
for i = 5, #ARGV, 2 do
    if redis.call('HGET', KEYS[8], ARGV[i]) ~= ARGV[i+1] then
        return redis.call('HGETALL', KEYS[8])
    end
end
redis.call('SET', KEYS[7], ARGV[2])
if #ARGV > 4 then redis.call('DEL', KEYS[8]) end
if ARGV[1] == '' then return 1 end
"""

# Когда снимка нет, старые команды не должны удалять будущие ответы в новой сессии.
READ_SNAPSHOT = """
if KEYS[3] ~= KEYS[1] and redis.call('GET', KEYS[3]) ~= ARGV[1] then return -1 end
-- Переносим только отсутствующий снимок, не заменяя уже записанные данные проекта.
for i = 4, #KEYS, 2 do
    local old = redis.call('HGETALL', KEYS[i + 1])
    if redis.call('EXISTS', KEYS[i]) == 1 then
        if redis.call('EXISTS', KEYS[1]) == 0 then
            redis.call('RENAME', KEYS[i], KEYS[1])
        else
            redis.call('DEL', KEYS[i])
        end
    end
    -- Удаление могло поступить в старую и новую область с разными версиями.
    for j = 1, #old, 2 do redis.call('HSETNX', KEYS[2], old[j], old[j+1]) end
    if #old > 0 then redis.call('DEL', KEYS[i + 1]) end
end
local payload = redis.call('GET', KEYS[1])
if not payload then redis.call('DEL', KEYS[2]); return {false, {}} end
redis.call('PERSIST', KEYS[2])
return {payload, redis.call('HGETALL', KEYS[2])}
"""


def apply_deletions(values, markers, applied, live=None):
    """Применяет каждую версию один раз, включая пакет с одинаковым номером операции."""
    processed = set()
    for field, event_id in markers.items():
        if event_id in applied:
            continue
        try:
            command = json.loads(field)
            if not isinstance(command, list) or len(command) not in (2, 3):
                raise ValueError()
            uid, key = command[:2]
            deleted = command[2] if len(command) == 3 else []
            if not isinstance(deleted, list) or not all(isinstance(item, str) for item in deleted):
                raise ValueError()
            if uid == "*" and key is not False:
                raise ValueError()
            if not isinstance(uid, str) or not (uid == "*" or uid.isdecimal() and int(uid) > 0):
                raise ValueError()
            if key is not None and key is not False and not isinstance(key, str):
                raise ValueError()
        except (ValueError, TypeError):
            raise StateSerializationError("Повреждена команда удаления переменных") from None
        if live is not None:
            # В работающем боте также отменяем таймеры сброшенного диалога.
            live({"userId": uid, "key": key, "deletedKeys": deleted})
        elif deleted:
            _apply_variable_deletion(values, uid, key, deleted)
        else:
            _apply_variable_deletion(values, uid, key)
        processed.add(event_id)
    applied.update(processed)


def apply_pending_deletions(module, markers):
    """Обрабатывает пропущенные уведомления, сохраняя новые ответы после живого удаления."""
    applied = module.__dict__.setdefault("_applied_variable_deletions", set())
    apply_deletions(module.user_data, markers, applied, getattr(module, "_delete_live_variables", None))


def remember_deletions(module, markers):
    """Не допускает повторной очистки свежего ответа из-за задержавшегося уведомления."""
    if not markers:
        return
    recent = module.__dict__.setdefault("_recent_variable_deletions", {})
    for event_id in markers.values():
        recent[event_id] = None
    while len(recent) > 256:
        recent.pop(next(iter(recent)))
    applied = getattr(module, "_applied_variable_deletions", None)
    if applied:
        applied.difference_update(markers.values())
