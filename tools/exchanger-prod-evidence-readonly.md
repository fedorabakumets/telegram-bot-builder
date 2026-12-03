# Причина ошибки обменников 2 декабря

Источник: read-only MCP BotCraft, проект 9, токен 5. Времена UTC.

```json
[
  {
    "id": 2547761,
    "content": "📝 set_variable [bot-setv-format-btc]: «compare_summary» = '💚 Дешевле всего: <b>6 776 ₽</b>\\n📊 Разброс цен: до <b>0 ₽</b> экономии' (было: None)",
    "type": "stdout",
    "timestamp": "2026-12-01T23:58:45.748Z"
  },
  {
    "id": 2547715,
    "content": "📝 set_variable [bot-setv-calc-btc]: «vortex_sort_key» = 999993224 (было: None, выражение: \"(1000000000 - int('{vortex_payment_raw}'.replace(' ', ''))) if '{vortex_payment_raw}'.strip() and int('{vortex_payment_raw}'.replace(' ', '')) > 0 else 0\")",
    "type": "stdout",
    "timestamp": "2026-12-01T23:58:45.082Z"
  },
  {
    "id": 2547713,
    "content": "📝 set_variable [bot-setv-calc-btc]: «vortex_comm_rate» = 0 (было: None, выражение: \"int(round(int('{vortex_payment_raw}'.replace(' ', '')) / float({vortex_btc}))) if float({vortex_btc}) > 0 and '{vortex_payment_raw}'.strip() else int({vortex_rate})\")",
    "type": "stdout",
    "timestamp": "2026-12-01T23:58:45.060Z"
  },
  {
    "id": 2547711,
    "content": "📝 set_variable [bot-setv-calc-btc]: «vortex_payment_label» = '6 776 ₽' (было: None, выражение: \"thousands(int('{vortex_payment_raw}'.replace(' ', ''))) + ' ₽' if '{vortex_payment_raw}'.strip() and int('{vortex_payment_raw}'.replace(' ', '')) > 0 else '{vortex_skip_reason}'\")",
    "type": "stdout",
    "timestamp": "2026-12-01T23:58:45.038Z"
  },
  {
    "id": 2547710,
    "content": "📝 set_variable [bot-setv-calc-btc]: «vortex_payment_fmt» = '6 776' (было: None, выражение: \"thousands(int('{vortex_payment_raw}'.replace(' ', ''))) if '{vortex_payment_raw}'.strip() else '0'\")",
    "type": "stdout",
    "timestamp": "2026-12-01T23:58:45.024Z"
  },
  {
    "id": 2547609,
    "content": "❌ code [bot-code-all-exchangers]: Telegram-аккаунт проекта: events_poll: EVENT_CURSOR_EXPIRED (409)",
    "type": "stderr",
    "timestamp": "2026-12-01T23:58:44.054Z"
  },
  {
    "id": 2547608,
    "content": "Доставка событий Telegram-аккаунта проекта остановлена\nTraceback (most recent call last):\n  File \"/app/cache/360844a03b22b8cc5c112b56685320f7c5919aed3d44e4bf8bbc285af5473308/обменники.py\", line 677, in _poll_events\n    result = await self._execute(\"events_poll\", targets=targets, resolve_targets=resolved_targets,\n             ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^\n  File \"/app/cache/360844a03b22b8cc5c112b56685320f7c5919aed3d44e4bf8bbc285af5473308/обменники.py\", line 732, in _execute\n    raise _ProjectTelegramRequestError(operation, code, response.status)\nbot_5._ProjectTelegramRequestError: Telegram-аккаунт проекта: events_poll: EVENT_CURSOR_EXPIRED (409)",
    "type": "stderr",
    "timestamp": "2026-12-01T23:58:44.051Z"
  },
  {
    "id": 2547590,
    "content": "💻 code [bot-code-all-exchangers]: запуск для 1612141295",
    "type": "stdout",
    "timestamp": "2026-12-01T23:58:43.885Z"
  },
  {
    "id": 2547578,
    "content": "📝 set_variable [bot-setv-init]: «vortex_btc» = '0' (было: None)",
    "type": "stdout",
    "timestamp": "2026-12-01T23:58:43.601Z"
  },
  {
    "id": 2547577,
    "content": "📝 set_variable [bot-setv-init]: «vortex_payment» = '0' (было: None)",
    "type": "stdout",
    "timestamp": "2026-12-01T23:58:43.593Z"
  }
]
```
