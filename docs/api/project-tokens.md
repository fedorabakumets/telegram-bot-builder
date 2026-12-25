# project-tokens

Эндпоинтов: **31**

### `GET` /api/projects/{id}/tokens

Список токенов (masked + botId)

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

`toPublicBotToken` + `botId` (префикс до `:`). Секреты вырезаны.

**Auth:** опционально `getOwnerIdFromRequest` — если сессия/PAT есть, проверяет `hasProjectAccess` (403/404); без auth всё равно отдаёт список.

**Клиент:** панель токенов проекта.

```bash
curl -s http://localhost:5000/api/projects/42/tokens -b cookies.txt
```

**Operation ID:** `get_api_projects_id_tokens_443b3cd56ddc3127`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | Числовой ID проекта | `"42"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Массив публичных токенов |
| 401 | Глобальный requireApiAuth (если включён) |
| 403 | Нет доступа (только при наличии ownerId) |
| 404 | Проект не найден (при auth) |

#### Пример ответа `200`

```json
[
  {
    "id": 7,
    "projectId": 42,
    "ownerId": 123456789,
    "name": "Основной бот",
    "token": "7123456789:••••••••",
    "isDefault": 1,
    "isActive": 1,
    "botUsername": "my_bot",
    "botFirstName": "My Bot",
    "messagesRetentionDays": 60,
    "autoRestart": 0,
    "maxRestartAttempts": 3,
    "logLevel": "WARNING",
    "protectContent": 0,
    "saveIncomingMedia": 0,
    "catchAllHandlers": 1,
    "contentCache": 1,
    "launchMode": "polling",
    "webhookBaseUrl": null,
    "webhookSecretToken": null,
    "userbotEnabled": 0,
    "userbotApiId": null,
    "userbotApiHash": null,
    "userbotSessionString": null,
    "botId": "7123456789"
  }
]
```

### `POST` /api/projects/{id}/tokens

Создать токен (или вернуть дубликат)

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

`insertBotTokenSchema`. `ownerId` из body игнорируется (сессия / owner проекта). При отсутствии `botUsername` — auto getMe. Дубликат того же `token` → **200** full. Новый → **201** full + WS `token-created`.

**Риск:** ответ содержит **сырой** Telegram token.

**Auth:** опционально `getOwnerIdFromRequest` + `hasProjectAccess` при сессии.

**Клиент:** модалка добавления бота; MCP `db_add_bot_token` (агенту отдаёт только безопасные поля без секрета).

```bash
curl -s -X POST http://localhost:5000/api/projects/42/tokens -b cookies.txt \
  -H 'Content-Type: application/json' \
  -d '{"name":"Основной","token":"7123…:AAH…"}'
```

**Operation ID:** `post_api_projects_id_tokens_8bb6b54e450b52e2`

**Тело запроса:** `CreateBotTokenBody`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | Числовой ID проекта | `"42"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Дубликат — существующая запись (полный token) |
| 201 | Создан (полный token) |
| 400 | Zod validation |
| 401 | Глобальный requireApiAuth |
| 403 | Нет доступа (при auth) |
| 404 | Проект не найден (при auth) |

#### Пример ответа `201`

```json
{
  "id": 7,
  "projectId": 42,
  "name": "Основной",
  "token": "<TELEGRAM_BOT_TOKEN>",
  "botUsername": "my_bot"
}
```

### `PUT` /api/projects/{id}/tokens/{tokenId}/bot-info

Обновить name/description бота в Telegram

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Body `{ field, value }`. `field`: `name` → setMyName, `description` → setMyDescription, `shortDescription` → setMyShortDescription. Пишет в локальную БД после успеха Telegram.

**Auth:** `requireTokenOwnership` (владелец/collaborator + сверка projectId).

**Клиент:** настройки профиля бота.

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/bot-info -b cookies.txt \
  -H 'Content-Type: application/json' \
  -d '{"field":"name","value":"Новое имя"}'
```

**Operation ID:** `put_api_projects_id_tokens_tokenId_bot_info_ed828250482dec72`

**Тело запроса:** `BotInfoUpdateRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Обновлено |
| 400 | Нет field/value / Invalid field / Telegram error |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
| 404 | Токен не найден в проекте |

#### Пример ответа `200`

```json
{
  "success": true,
  "field": "name",
  "value": "Новое имя"
}
```

### `GET` /api/projects/{id}/tokens/{tokenId}/settings

Безопасные настройки бота без токена и ENV

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_id_tokens_tokenId_settings_137e9b952e2b1d35`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | — | — |
| `tokenId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Настройки существующего бота проекта |
| 400 | Некорректные параметры |
| 401 | Нет авторизации |
| 403 | Нет доступа к проекту |
| 404 | Бот или пользователь не найдены |
| 500 | Не удалось прочитать данные |

### `GET` /api/projects/{id}/tokens/first

Дефолтный токен для codegen (.env)

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Дефолтный токен проекта (`getDefaultBotToken`, иначе любой). Ответ: `{ hasToken, id, token }` — **сырой** Telegram token + id.

**Риск:** не логировать тело. `Cache-Control: no-store`.

**Auth:** cookie / Bearer PAT + `requireProjectAccess`.

**Клиент:** `use-code-generator` (BOT_TOKEN + env-variables по `id`).

```bash
curl -s http://localhost:5000/api/projects/42/tokens/first -b cookies.txt
```

**Operation ID:** `get_api_projects_id_tokens_first_7a1e2cd760b1063e`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | Числовой ID проекта | `"42"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Сырой token + id, или hasToken=false |
| 400 | Невалидный id проекта |
| 401 | Нет session cookie и Bearer PAT |
| 403 | Нет доступа к проекту |

#### Пример ответа `200`

```json
{
  "hasToken": true,
  "id": 7,
  "token": "<TELEGRAM_BOT_TOKEN>"
}
```

### `GET` /api/projects/{id}/tokens/list

Безопасный whitelist список токенов

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Только `BotTokenListItem` (без token и прочих секретов). MCP/агенты.

**Auth:** cookie / Bearer PAT + `requireProjectAccess`.

**Клиент:** MCP `db_list_bot_tokens` (не UI; UI — `GET …/tokens`).

```bash
curl -s http://localhost:5000/api/projects/42/tokens/list -b cookies.txt
```

**Operation ID:** `get_api_projects_id_tokens_list_0139a121a4a86cd3`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | Числовой ID проекта | `"42"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Whitelist-массив |
| 400 | Невалидный id |
| 401 | Нет session cookie и Bearer PAT |
| 403 | Нет доступа к проекту |

#### Пример ответа `200`

```json
[
  {
    "id": 7,
    "name": "Основной бот",
    "botUsername": "my_bot",
    "botFirstName": "My Bot",
    "isDefault": 1,
    "isActive": 1,
    "projectId": 42,
    "messagesRetentionDays": 60
  }
]
```

### `POST` /api/projects/{id}/tokens/parse

Распарсить bot token через Telegram getMe

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Body `{ token }`. Вызывает `getMe`, `getMyDescription`, `getMyShortDescription`, опционально фото. **Нет** middleware `requireProjectAccess` / ownership — только глобальный `requireApiAuth` (если включён). `:id` в URL не влияет на Telegram.

Невалидный / отозванный token Telegram → **400** (`Invalid bot token or failed to get bot info`), не 500.

**Клиент:** форма добавления токена (превью @username); MCP `PostApiProjectsTokensParse` / эквивалент превью перед `db_add_bot_token`.

```bash
curl -s -X POST http://localhost:5000/api/projects/42/tokens/parse -b cookies.txt \
  -H 'Content-Type: application/json' \
  -d '{"token":"7123…:AAH…"}'
```

**Operation ID:** `post_api_projects_id_tokens_parse_06b82c0d03ea7222`

**Тело запроса:** `ParseTokenRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | Числовой ID проекта | `"42"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Поля бота для формы |
| 400 | Нет token в body; либо Telegram отклонил token (ok:false / HTTP не 200) — `Invalid bot token or failed to get bot info` |
| 500 | Сеть / Telegram недоступен (`Failed to connect…`). Ошибка логирования при пустом `result` больше не отдаёт 500. |

#### Пример ответа `200`

```json
{
  "botFirstName": "My Bot",
  "botUsername": "my_bot",
  "botDescription": "Описание бота",
  "botShortDescription": "Кратко",
  "botPhotoUrl": null,
  "botCanJoinGroups": 1,
  "botCanReadAllGroupMessages": 0,
  "botSupportsInlineQueries": 0,
  "botHasMainWebApp": 0
}
```

### `DELETE` /api/projects/{projectId}/tokens/{tokenId}

Удалить токен бота проекта

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Останавливает бота и удаляет токен. Сверка `token.projectId` с `:projectId`.

**Auth:** `requireTokenOwnership` → `hasProjectAccess`.

**Side-effect:** WS `token-deleted`.

```bash
curl -s -X DELETE http://localhost:5000/api/projects/42/tokens/7 -b cookies.txt
```

**Operation ID:** `delete_api_projects_projectId_tokens_tokenId_8327d9448fe4c0e6`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Токен удалён |
| 400 | Некорректный projectId или tokenId |
| 401 | Не авторизован |
| 403 | Нет доступа к проекту токена |
| 404 | Токен не найден в этом проекте |

#### Пример ответа `200`

```json
{
  "message": "Token deleted successfully"
}
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}

Обновить токен (masked ответ)

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

`insertBotTokenSchema.partial()`. Маскированный/`••••` token **игнорируется** (`isMaskedOrPlaceholderToken`). Ответ — `toPublicBotToken`. WS `token-updated` (source=api).

**Auth:** опционально `getOwnerIdFromRequest` + `hasProjectAccess`; при auth также сверка `token.projectId`.

**Клиент:** TokenDisplayEdit; MCP `db_update_bot_token` (агенту отдаёт только безопасные поля без секрета).

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7 -b cookies.txt \
  -H 'Content-Type: application/json' -d '{"name":"Новое имя"}'
```

**Operation ID:** `put_api_projects_id_tokens_tokenId_53fe45ccefb18209`

**Тело запроса:** `UpdateBotTokenBody`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Публичный токен |
| 400 | Zod validation |
| 401 | Глобальный requireApiAuth |
| 403 | Нет доступа (при auth) |
| 404 | Проект/токен не найден |

#### Пример ответа `200`

```json
{
  "id": 7,
  "projectId": 42,
  "ownerId": 123456789,
  "name": "Основной бот",
  "token": "7123456789:••••••••",
  "isDefault": 1,
  "isActive": 1,
  "botUsername": "my_bot",
  "botFirstName": "My Bot",
  "messagesRetentionDays": 60,
  "autoRestart": 0,
  "maxRestartAttempts": 3,
  "logLevel": "WARNING",
  "protectContent": 0,
  "saveIncomingMedia": 0,
  "catchAllHandlers": 1,
  "contentCache": 1,
  "launchMode": "polling",
  "webhookBaseUrl": null,
  "webhookSecretToken": null,
  "userbotEnabled": 0,
  "userbotApiId": null,
  "userbotApiHash": null,
  "userbotSessionString": null
}
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/auto-restart

Автоперезапуск бота

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Передайте хотя бы одно поле. `autoRestart` принимает 0 или 1, `maxRestartAttempts` принимает 1–10. Значение `inherit` возвращает наследование выбранного поля.

**Auth:** `requireTokenOwnership`. WS `token-updated`. Флаги попадают в env бота при следующем запуске.

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/auto-restart \
  -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"autoRestart":1,"maxRestartAttempts":3}'
```

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_auto_restart_478ff1a315c6e4eb`

**Тело запроса:** `AutoRestartRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Сохранено |
| 400 | Флаг не 0/1 или значение вне диапазона |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
| 404 | Токен не найден |

#### Пример ответа `200`

```json
{
  "success": true,
  "autoRestart": 1,
  "maxRestartAttempts": 3,
  "inheritAutoRestart": false,
  "inheritMaxRestartAttempts": false
}
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/catch-all-handlers

Catch-all обработчики (CATCH_ALL_HANDLERS)

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

`catchAllHandlers` 0|1 — генерация handle_unhandled_* / fallback_callback.

**Auth:** `requireTokenOwnership`. WS `token-updated`. В env бота (при следующем запуске) — 0/1.

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/catch-all-handlers \
  -b cookies.txt -H 'Content-Type: application/json' -d '{"catchAllHandlers":1}'
```

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_catch_all_handlers_3153b56724d52fb7`

**Тело запроса:** `CatchAllHandlersRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Сохранено |
| 400 | Флаг не 0/1 или значение вне диапазона |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
| 404 | Токен не найден |

#### Пример ответа `200`

```json
{
  "success": true,
  "catchAllHandlers": 1
}
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/content-cache

Живое обновление _content (CONTENT_CACHE)

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

`contentCache` 0|1 — load/reload_content / redis subscribe. get_content всегда.

**Auth:** `requireTokenOwnership`. WS `token-updated`. В env бота (при следующем запуске) — 0/1.

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/content-cache \
  -b cookies.txt -H 'Content-Type: application/json' -d '{"contentCache":1}'
```

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_content_cache_0dd5845b6ce1af87`

**Тело запроса:** `ContentCacheRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Сохранено |
| 400 | Флаг не 0/1 или значение вне диапазона |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
| 404 | Токен не найден |

#### Пример ответа `200`

```json
{
  "success": true,
  "contentCache": 1
}
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/env-batch

Batch-обновление env / системных ключей

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

`changes[]`: create/update/delete. Системные KEY → bot_tokens / project (BOT_TOKEN, ADMIN_IDS, USER_DATABASE, LOG_LEVEL, PROTECT_CONTENT, …). Остальные → bot_env_variables. WS `token-updated` при обновлении полей токена.

**Маскированные секреты не пишутся в БД.** Значение `BOT_TOKEN` вида `123456:••••••••` / с `•` `*` `…` / не `digits:secret` → `skipped:BOT_TOKEN:masked` (тот же `isMaskedOrPlaceholderToken`, что у PUT токена). `WEBHOOK_SECRET_TOKEN` с символами маски → `skipped:WEBHOOK_SECRET_TOKEN:masked`. Иначе Studio могла затереть реальный токен маской из GET и бот стартовал бы с Not Found.

**Auth:** `requireTokenOwnership`.

**Клиент:** `BotEnvPanel` / `use-env-pending-changes` (save / saveAndRestart).

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/env-batch \
  -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"changes":[{"action":"update","key":"LOG_LEVEL","value":"WARNING"}]}'
```

Маскированный BOT_TOKEN (не меняет БД):

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/env-batch \
  -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"changes":[{"action":"update","key":"BOT_TOKEN","value":"7123456789:••••••••"}]}'
# → {"success":true,"applied":1,"results":["skipped:BOT_TOKEN:masked"]}
```

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_env_batch_6e67cadfc1554597`

**Тело запроса:** `ProjectTokenEnvBatchRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Применено (в results могут быть skipped:*:masked) |
| 400 | Пустой changes |
| 401 | Не авторизован |
| 403 | Нет владения |

#### Пример ответа `200`

```json
{
  "success": true,
  "applied": 1,
  "results": [
    "updated:LOG_LEVEL"
  ]
}
```

### `GET` /api/projects/{projectId}/tokens/{tokenId}/env-variables

Список env токена (секреты маскируются)

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

`{ items, count }`. Секреты → `••••••••`.

**Auth:** `requireTokenOwnership`. Reveal — отдельный path.

**Клиент:** `use-env-variables` / BotEnvRow.

```bash
curl -s http://localhost:5000/api/projects/42/tokens/7/env-variables -b cookies.txt
```

**Operation ID:** `get_api_projects_projectId_tokens_tokenId_env_variables_b074e217d24e5578`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Список |
| 401 | Не авторизован |
| 403 | Нет владения токеном |

#### Пример ответа `200`

```json
{
  "items": [
    {
      "id": 15,
      "tokenId": 7,
      "key": "API_KEY",
      "value": "••••••••",
      "isSecret": 1
    }
  ],
  "count": 1
}
```

### `POST` /api/projects/{projectId}/tokens/{tokenId}/env-variables

Создать env-переменную

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

`key` regex `^[A-Z][A-Z0-9_]*$`. 409 если ключ есть.

**Auth:** `requireTokenOwnership`. Reveal — отдельный path.

```bash
curl -s -X POST http://localhost:5000/api/projects/42/tokens/7/env-variables \
  -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"key":"API_KEY","value":"secret","isSecret":1}'
```

**Operation ID:** `post_api_projects_projectId_tokens_tokenId_env_variables_e6e25ab93f4c5c20`

**Тело запроса:** `ProjectTokenEnvCreateBody`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 201 | Создана (сырое value) |
| 400 | Некорректный key |
| 401 | Не авторизован |
| 403 | Нет владения |
| 409 | Ключ уже существует |

#### Пример ответа `201`

```json
{
  "id": 15,
  "tokenId": 7,
  "key": "API_KEY",
  "value": "secret",
  "isSecret": 1
}
```

### `DELETE` /api/projects/{projectId}/tokens/{tokenId}/env-variables/{id}

Удалить env-переменную

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Auth:** `requireTokenOwnership`.

```bash
curl -s -X DELETE http://localhost:5000/api/projects/42/tokens/7/env-variables/15 \
  -b cookies.txt
```

**Operation ID:** `delete_api_projects_projectId_tokens_tokenId_env_variables_id_09470447009b2e93`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `id` | path | да | ID переменной env | `"15"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Удалена |
| 401 | Не авторизован |
| 403 | Нет владения |
| 404 | Не найдена |

#### Пример ответа `200`

```json
{
  "success": true
}
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/env-variables/{id}

Обновить env-переменную

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Partial `{ key?, value?, isSecret? }`. Чужой id → 404 (сверка tokenId).

**Auth:** `requireTokenOwnership`.

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/env-variables/15 \
  -b cookies.txt -H 'Content-Type: application/json' -d '{"value":"new"}'
```

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_env_variables_id_74553502a626c604`

**Тело запроса:** `ProjectTokenEnvUpdateBody`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `id` | path | да | ID переменной env | `"15"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Обновлена |
| 400 | Некорректный id/key |
| 401 | Не авторизован |
| 403 | Нет владения |
| 404 | Не найдена / чужой tokenId |
| 409 | Конфликт key |

### `GET` /api/projects/{projectId}/tokens/{tokenId}/env-variables/{id}/reveal

Раскрыть секретное значение env токена

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Риск:** ответ содержит **сырое** значение env. В списке секреты маскируются. Не логируйте тело ответа.

Сверка `variable.tokenId` с `:tokenId` (чужой id → 404).

**Auth:** `requireTokenOwnership` (владелец/collaborator + IDOR-check projectId).

**Клиент:** `use-env-variables` / BotEnvRow (кнопка «показать»).

```bash
curl -s http://localhost:5000/api/projects/42/tokens/7/env-variables/15/reveal \
  -b cookies.txt
```

**Operation ID:** `get_api_projects_projectId_tokens_tokenId_env_variables_id_reveal_aabc67f8558f15a9`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | ID проекта | `"42"` |
| `tokenId` | path | да | ID токена бота | `"7"` |
| `id` | path | да | ID переменной env | `"15"` |
| `connect.sid` | cookie | нет | Session cookie Studio. Не нужна при Bearer PAT. Без обоих — 401. | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Сырое значение |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
| 404 | Не найдено / чужой tokenId |

#### Пример ответа `200`

```json
{
  "value": "super-secret-api-key"
}
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/launch-settings

Режим запуска polling/webhook

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Передайте хотя бы одно поле. `launchMode` принимает polling, webhook или inherit. `webhookBaseUrl` принимает адрес, null для адреса сервера или inherit для настройки проекта. Транспорт применяется при следующем запуске. Секрет в ответе отсутствует.

**Auth:** `requireTokenOwnership`. WS `token-updated`.

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/launch-settings \
  -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"launchMode":"polling"}'
```

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_launch_settings_3a62d04ebc675e80`

**Тело запроса:** `LaunchSettingsRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Сохранено |
| 400 | Недопустимое значение |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
| 404 | Токен не найден |

#### Пример ответа `200`

```json
{
  "success": true,
  "launchMode": "polling",
  "inheritLaunchMode": false,
  "webhookBaseUrl": null,
  "inheritBotSettings": []
}
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/log-level

Уровень логирования бота

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

`logLevel`: DEBUG|INFO|WARNING|ERROR. LOG_LEVEL попадёт в env бота при следующем запуске. WS `token-updated`.

**Auth:** `requireTokenOwnership`.

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/log-level \
  -b cookies.txt -H 'Content-Type: application/json' -d '{"logLevel":"WARNING"}'
```

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_log_level_139232e1cf093e3d`

**Тело запроса:** `LogLevelRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Сохранено |
| 400 | Недопустимое значение |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
| 404 | Токен не найден |

#### Пример ответа `200`

```json
{
  "success": true,
  "logLevel": "WARNING"
}
```

### `DELETE` /api/projects/{projectId}/tokens/{tokenId}/logs

Очистить live-логи токена

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Удаляет live-логи (без launch_id) из БД и буфера.

**Auth:** cookie / Bearer PAT + `requireProjectAccess`.

```bash
curl -s -X DELETE http://localhost:5000/api/projects/42/tokens/7/logs -b cookies.txt
```

**Operation ID:** `delete_api_projects_projectId_tokens_tokenId_logs_a12504887a7f7a5c`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Очищено |
| 400 | Некорректные id |
| 401 | Не авторизован |
| 403 | Нет доступа |

#### Пример ответа `200`

```json
{
  "success": true
}
```

### `GET` /api/projects/{projectId}/tokens/{tokenId}/logs

Live-логи бота (bot_logs)

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Без from/to — последние строки текущего запуска (default limit=500, максимум 1000).

С from/to — сохранённые логи всех запусков токена за период [from, to). Даты ISO с часовым поясом. Для следующей страницы передайте beforeId, равный минимальному id предыдущей страницы. Страницы выбираются по id, строки ответа отсортированы по времени.

**Auth:** cookie / Bearer PAT + `requireProjectAccess`.

**Клиент:** терминал логов бота.

```bash
curl -s 'http://localhost:5000/api/projects/42/tokens/7/logs?limit=100' -b cookies.txt
```

**Operation ID:** `get_api_projects_projectId_tokens_tokenId_logs_b816ce9e34988bf0`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `from` | query | нет | Начало периода ISO; требуется вместе с to | — |
| `to` | query | нет | Конец периода ISO; должен быть позже from | — |
| `beforeId` | query | нет | Загрузить id меньше курсора; только при заданном периоде | — |
| `limit` | query | нет | Максимум строк логов: 1–1000 (по умолчанию 500) | `"500"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Массив строк логов |
| 400 | Некорректные id, границы периода, лимит или курсор |
| 401 | Не авторизован |
| 403 | Нет доступа к проекту |

#### Пример ответа `200`

```json
[
  {
    "id": 1001,
    "projectId": 42,
    "tokenId": 7,
    "launchId": null,
    "content": "Bot started successfully",
    "type": "stdout",
    "timestamp": "2026-08-11T12:00:00.000Z"
  }
]
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/messages-retention

Срок хранения сообщений диалога

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Обновляет `messagesRetentionDays`. `0` — без автоочистки; иначе раз в час чистит `bot_messages` старше N дней. `message_activity_daily` не трогается.

**Auth:** `requireTokenOwnership`. **Side-effect:** WS `token-updated`.

**Клиент:** настройки токена / retention.

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/messages-retention \
  -b cookies.txt -H 'Content-Type: application/json' -d '{"messagesRetentionDays":60}'
```

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_messages_retention_2d9a7efacabdac9a`

**Тело запроса:** `UpdateMessagesRetentionRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Настройка сохранена |
| 400 | Неверный ID или значение вне whitelist |
| 401 | Не авторизован |
| 403 | Нет доступа к проекту токена |
| 404 | Токен не найден |

#### Пример ответа `200`

```json
{
  "success": true,
  "messagesRetentionDays": 60
}
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/protect-content

Защита контента (PROTECT_CONTENT)

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

`protectContent` 0|1 → env бота PROTECT_CONTENT=true/false.

**Auth:** `requireTokenOwnership`. WS `token-updated`. Флаги попадают в env бота при следующем запуске.

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/protect-content \
  -b cookies.txt -H 'Content-Type: application/json' -d '{"protectContent":1}'
```

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_protect_content_8eafec40dcda8ea9`

**Тело запроса:** `ProtectContentRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Сохранено |
| 400 | Флаг не 0/1 или значение вне диапазона |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
| 404 | Токен не найден |

#### Пример ответа `200`

```json
{
  "success": true,
  "protectContent": 1
}
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/save-incoming-media

Сохранять входящие медиа

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

`saveIncomingMedia` 0|1 → env бота SAVE_INCOMING_MEDIA.

**Auth:** `requireTokenOwnership`. WS `token-updated`. Флаги попадают в env бота при следующем запуске.

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/save-incoming-media \
  -b cookies.txt -H 'Content-Type: application/json' -d '{"saveIncomingMedia":1}'
```

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_save_incoming_media_42e0d27e5f4c3f3c`

**Тело запроса:** `SaveIncomingMediaRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Сохранено |
| 400 | Флаг не 0/1 или значение вне диапазона |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
| 404 | Токен не найден |

#### Пример ответа `200`

```json
{
  "success": true,
  "saveIncomingMedia": 1
}
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/track-group-membership

Сохранить слежение за участием бота в группах

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Настройка сохранена, token-updated публикуется отдельно; применение ENV при следующем запуске.

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_track_group_membership_f066ec46aa06032c`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `tokenId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Настройка записана |
| 400 | Флаг не 0/1 или значение вне диапазона |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
| 404 | Токен не найден |
| 500 | Ошибка обновления |

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/track-user-blocks

Отслеживание блокировок пользователей

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

`trackUserBlocks` 0|1 — обработчик Telegram my_chat_member и системные события в диалогах.

**Auth:** `requireTokenOwnership`. WS `token-updated`. В env бота (при следующем запуске) — 0/1.



**Operation ID:** `put_api_projects_projectId_tokens_tokenId_track_user_blocks_7dbf340b04c2dffa`

**Тело запроса:** `TrackUserBlocksRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Сохранено |
| 400 | Флаг не 0/1 или значение вне диапазона |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
| 404 | Токен не найден |

#### Пример ответа `200`

```json
{
  "success": true,
  "trackUserBlocks": 1
}
```

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/userbot

Настройки Telethon userbot

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Сохраняет `userbotEnabled` 0|1 и apiId/hash/session; USERBOT_* попадут в env бота при следующем запуске. Пропущенные поля не меняются. API ID: null или пустая строка очищают значение; API Hash и session string: null, пустая строка или маска сохраняют секрет. MCP: `db_set_userbot_settings`. Автоматического перезапуска нет. WS `token-updated` (changedFields: userbotEnabled).

**Auth:** `requireTokenOwnership`.

```bash
curl -s -X PUT http://localhost:5000/api/projects/42/tokens/7/userbot \
  -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"userbotEnabled":1,"userbotApiId":"123","userbotApiHash":"abc","userbotSessionString":null}'
```

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_userbot_fd8b7550187fae6d`

**Тело запроса:** `UserbotPutRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Сохранено |
| 400 | userbotEnabled не 0/1 |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
| 404 | Токен не найден |

#### Пример ответа `200`

```json
{
  "success": true,
  "userbotEnabled": 1
}
```

### `POST` /api/projects/{projectId}/tokens/{tokenId}/userbot/send-code

Userbot auth: отправить код

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Шаг 1: `{ apiId, apiHash?, phone }` → Python `userbotAuth`. При пропуске, пустой строке или маске apiHash используется сохранённый API Hash. MCP: `db_userbot_send_code`. Сначала сохраните API ID и Hash через настройки userbot. При успешной отправке кода WS `userbot-auth-progress` передаёт шаг `code` и телефон вкладкам с доступом к проекту; код и секреты не передаются.

**Auth:** `requireTokenOwnership`.

```bash
curl -s -X POST http://localhost:5000/api/projects/42/tokens/7/userbot/send-code \
  -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"apiId":"123","apiHash":"abc","phone":"+79001234567"}'
```

**Operation ID:** `post_api_projects_projectId_tokens_tokenId_userbot_send_code_8a3615c3873252ee`

**Тело запроса:** `UserbotSendCodeRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Результат send_code |
| 400 | Валидация body |
| 401 | Не авторизован |
| 403 | Нет владения токеном |

#### Пример ответа `200`

```json
{
  "ok": true
}
```

### `POST` /api/projects/{projectId}/tokens/{tokenId}/userbot/sign-in

Userbot auth: код из SMS/Telegram

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Шаг 2: `{ phone, code }`. При `needs_2fa` WS `userbot-auth-progress` передаёт шаг `2fa` и телефон. При `session_string` — сохраняет в БД + userbotEnabled=1 и отправляет WS `token-updated` всем вкладкам с доступом к проекту. Секрет сессии в событие не включается. WS `userbot-auth-progress` передаёт шаг `done` после входа.

**Auth:** `requireTokenOwnership`.

```bash
curl -s -X POST http://localhost:5000/api/projects/42/tokens/7/userbot/sign-in \
  -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"phone":"+79001234567","code":"12345"}'
```

**Operation ID:** `post_api_projects_projectId_tokens_tokenId_userbot_sign_in_9eaeee4d1d08853f`

**Тело запроса:** `UserbotSignInRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Результат / needs_2fa / session |
| 400 | Валидация body |
| 401 | Не авторизован |
| 403 | Нет владения токеном |

### `POST` /api/projects/{projectId}/tokens/{tokenId}/userbot/sign-in-2fa

Userbot auth: пароль 2FA

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Шаг 3: `{ password }`. При успехе сохраняет session + userbotEnabled=1 и отправляет WS `token-updated` всем вкладкам с доступом к проекту. Секрет сессии в событие не включается. WS `userbot-auth-progress` передаёт шаг `done` после входа.

**Auth:** `requireTokenOwnership`.

```bash
curl -s -X POST http://localhost:5000/api/projects/42/tokens/7/userbot/sign-in-2fa \
  -b cookies.txt -H 'Content-Type: application/json' -d '{"password":"…"}'
```

**Operation ID:** `post_api_projects_projectId_tokens_tokenId_userbot_sign_in_2fa_7831afac81178311`

**Тело запроса:** `UserbotSignIn2faRequest`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | Числовой ID проекта | `"42"` |
| `tokenId` | path | да | Числовой ID токена бота | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Результат 2FA |
| 400 | Валидация body |
| 401 | Не авторизован |
| 403 | Нет владения токеном |
