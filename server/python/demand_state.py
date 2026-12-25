"""@fileoverview Снимок пользовательского состояния при засыпании и пробуждении бота."""

from demand_state_codec import StateSerializationError, decode_state, encode_state
from demand_state_mutations import (READ_SNAPSHOT, WRITE_SNAPSHOT, apply_deletions,
                                    apply_pending_deletions, remember_deletions)


SAVE_AND_ACK = WRITE_SNAPSHOT + """
local payload = redis.call('HGET', KEYS[2], ARGV[1])
if not payload then return 0 end
redis.call('HDEL', KEYS[2], ARGV[1])
redis.call('ZREM', KEYS[1], ARGV[1])
redis.call('DECRBY', KEYS[4], string.len(payload))
return 1
"""


class DemandState:
    """Хранит словарь сценария отдельно для проекта и записи токена.

    Снимок не имеет срока удаления. Ошибка сериализации должна запрещать сон
    и подтверждение обновления; исключения не содержат пользовательских значений.
    """

    def __init__(self, queue, project_id, token_id, max_bytes=2 * 1024 * 1024, *, legacy_project_id=None):
        """Выбирает ключ в том же Redis-слоте, что и очередь Telegram-бота."""
        if max_bytes < 1:
            raise ValueError("Ограничение снимка должно быть положительным")
        self.queue = queue
        self.max_bytes = max_bytes
        prefix = queue.keys[0].rsplit(":", 1)[0]
        self.key = f"{prefix}:state:{int(project_id)}:{int(token_id)}"
        self.deletions = f"{self.key}:deletions"
        # Порядок приоритета старых снимков: текущая группа, общая группа, отдельный воркер.
        groups = (legacy_project_id, 0, -int(project_id)) if int(project_id) > 0 else ()
        self.legacy_keys = [f"{prefix}:state:{int(group)}:{int(token_id)}"
                            for group in dict.fromkeys(groups) if group is not None and group != int(project_id)]

    def _snapshot(self, module):
        """Сериализует только user_data, не захватывая клиент, модуль или секреты окружения."""
        if not hasattr(module, "user_data"):
            raise StateSerializationError("Модуль не содержит user_data")
        return encode_state(module.user_data, self.max_bytes)

    async def load_into(self, module, lease_key=None, lease_owner=None):
        """Применяет накопленные удаления до передачи снимка обработчикам."""
        target = getattr(module, "user_data", None)
        if type(target) is not dict:
            raise StateSerializationError("Модуль не содержит словарь user_data")
        module._applied_variable_deletions = set()
        keys = [self.key, self.deletions, lease_key or self.key]
        for key in self.legacy_keys:
            keys.extend((key, f"{key}:deletions"))
        while True:
            result = await self.queue._client().eval(READ_SNAPSHOT, len(keys), *keys, lease_owner or "")
            if result == -1:
                raise RuntimeError("Потеряна блокировка перед восстановлением состояния direct")
            payload, pairs = result
            if payload is None:
                return
            restored = decode_state(payload, self.max_bytes)
            if pairs:
                markers = dict(zip(pairs[::2], pairs[1::2]))
                apply_deletions(restored, markers, set())
                updated = encode_state(restored, self.max_bytes)
                saved = await self._write(updated, markers, lease_key, lease_owner, original=payload)
                if saved != 1:
                    # Другой владелец обновил снимок или поступила новая команда.
                    continue
                remember_deletions(module, markers)
            target.clear()
            target.update(restored)
            # Слушатель direct мог очистить старый словарь до подстановки снимка.
            # Команды, поступившие после чтения, ещё раз применятся перед обработкой.
            module._applied_variable_deletions.clear()
            return

    async def apply_pending(self, module):
        """Исключает удалённые значения из контекста до обработки следующего события."""
        markers = await self.queue._client().hgetall(self.deletions)
        if markers:
            apply_pending_deletions(module, markers)

    async def _write(self, payload, markers, lease_key, lease_owner, original="", update_id=""):
        """Сверяет исходный снимок, команды и владельца в одной операции вместе с ACK."""
        keys = [*self.queue.keys, self.key, self.deletions]
        if lease_key:
            keys.append(lease_key)
        args = [str(update_id), payload, lease_owner or "", original]
        for field, event_id in markers.items():
            args.extend((field, event_id))
        result = await self.queue._client().eval(SAVE_AND_ACK, len(keys), *keys, *args)
        if result == -1:
            raise RuntimeError("Потеряна блокировка перед сохранением состояния direct")
        return result

    async def save(self, module):
        """Сохраняет снимок до выгрузки; неподдерживаемый тип вызывает явную ошибку."""
        await self.save_and_ack(module, "")

    async def clear(self):
        """Удаляет устаревший снимок при явном возврате к обычному polling."""
        await self.queue._client().delete(self.key, self.deletions)

    async def save_and_ack(self, module, update_id, lease_key=None, lease_owner=None):
        """Атомарно сохраняет состояние и ACK; direct дополнительно проверяет lease."""
        markers = {}
        while True:
            payload = self._snapshot(module)
            result = await self._write(payload, markers, lease_key, lease_owner, update_id=update_id)
            if not isinstance(result, list):
                remember_deletions(module, markers)
                return
            markers = dict(zip(result[::2], result[1::2]))
            apply_pending_deletions(module, markers)
