# project-bot

Эндпоинтов: **21**

### `POST` /api/projects/{id}/bot/restart

Перезапустить бота

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Stop → cooldown → start. С `tokenId` — конкретный бот; без — legacy (инстанс + default). **MCP:** `db_restart_bot`.

```bash
curl -s -X POST -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"tokenId":7}' 'http://localhost:5000/api/projects/42/bot/restart'
```

**Operation ID:** `post_api_projects_id_bot_restart_7fdf9e4f2326a50e`

**Тело запроса:** `ProjectBotTokenBody`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | ID проекта | `"42"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Перезапущен |
| 401 | Нет session / PAT |
| 403 | Нет доступа / чужой tokenId |

#### Пример ответа `200`

```json
{
  "message": "Бот успешно перезапущен",
  "processId": "12345"
}
```

### `POST` /api/projects/{id}/bot/restart-all

Принять массовый перезапуск в фоне

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Сразу возвращает 202 и jobId; это принятие, а не подтверждение перезапуска. Опросите GET /api/projects/{id}/bot/restart-all/jobs/{jobId} до completed или failed. Повтор во время работы возвращает тот же jobId и не запускает вторую работу. Перезапускаются только running-боты. Результат может содержать частичные ошибки. Задания хранятся в памяти панели до часа: после перезапуска панели GET даёт 404, при котором нужно перечитать статусы ботов, а не считать операцию успешной.

**Operation ID:** `post_api_projects_id_bot_restart_all_647e086d9ebad916`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | ID проекта | `"42"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 202 | Задание принято либо уже выполняется |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 409 | Другой перезапуск проекта уже выполняется |
| 503 | Запрос отклонён |

#### Пример ответа `202`

```json
{
  "jobId": "6c93054e-074a-4d15-9d72-c2e09f8eb7dc",
  "projectId": 42,
  "status": "queued",
  "progress": {
    "phase": "queued",
    "total": 0,
    "completed": 0,
    "stopped": 0,
    "stopFailed": 0,
    "attempted": 0,
    "restarted": 0,
    "failed": 0,
    "results": []
  },
  "createdAt": "2026-11-21T09:00:00.000Z",
  "updatedAt": "2026-11-21T09:00:00.000Z"
}
```

### `POST` /api/projects/{id}/bot/restart-all/jobs

Поставить перезапуск ботов в очередь

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_id_bot_restart_all_jobs_794a95327b883f14`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 202 | Поставить перезапуск ботов в очередь |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |
| 503 | Запрос отклонён |

### `GET` /api/projects/{id}/bot/restart-all/jobs/{jobId}

Прочитать прогресс массового перезапуска

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Доступ заново проверяется для проекта. Чужой или утраченный jobId не раскрывает результаты. Опрос не блокируется на длительных операциях остановки и запуска.

**Operation ID:** `get_api_projects_id_bot_restart_all_jobs_jobId_cd572dfdcd485104`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | ID проекта | `"42"` |
| `jobId` | path | да | — | — |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Текущий снимок задания |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Задание не найдено либо истекло; перечитайте статусы ботов |
| 409 | Другой перезапуск проекта уже выполняется |
| 503 | Запрос отклонён |

### `POST` /api/projects/{id}/bot/start

Запустить бота

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Старт по `tokenId` (или default). Сырой `token` не принимается. **Клиент/MCP:** `use-bot-mutations`, `db_start_bot`.

```bash
curl -s -X POST -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"tokenId":7}' 'http://localhost:5000/api/projects/42/bot/start'
```

**Operation ID:** `post_api_projects_id_bot_start_989a74f87fe7b3d5`

**Тело запроса:** `ProjectBotTokenBody`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | ID проекта | `"42"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Запущен |
| 400 | Уже running / нет токена / сырой token |
| 401 | Нет session / PAT |
| 403 | Нет доступа / чужой tokenId |

#### Пример ответа `200`

```json
{
  "message": "Бот успешно запущен",
  "processId": "12345",
  "tokenUsed": true
}
```

### `POST` /api/projects/{id}/bot/start-offline-all

Запустить всех офлайн-ботов проекта

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Последовательно запускает токены проекта со status !== running и действительным токеном. Уже running и токены с isActive=0 (Telegram отклонил) не трогает (в отличие от restart-all).

**Доступ:** `requireProjectAccess`.

**Side-effects:** WS `bot-started`, `start-offline-progress` (без секретов; см. docs/api/realtime-events.md).

**Клиент:** `use-bot-mutations` / BotManagement. MCP: `db_start_offline_bots`.

При большом числе токенов HTTP долгий (пауза ~400ms между стартами).

```bash
curl -s -X POST http://localhost:5000/api/projects/1/bot/start-offline-all -b cookies.txt
```

**Operation ID:** `post_api_projects_id_bot_start_offline_all_6805be7354e569c7`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | ID проекта | `"42"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Сводка запуска |
| 400 | Неверный ID проекта |
| 401 | Не авторизован |
| 403 | Нет доступа к проекту |
| 404 | Токены не найдены |

#### Пример ответа `200`

```json
{
  "started": 2,
  "failed": 0,
  "skippedRunning": 1,
  "results": [
    {
      "tokenId": 7,
      "success": true,
      "processId": "12345"
    },
    {
      "tokenId": 8,
      "success": true,
      "processId": "12346"
    }
  ]
}
```

### `GET` /api/projects/{id}/bot/statuses

Статусы всех ботов проекта

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Один ответ вместо N запросов `GET /api/tokens/{tokenId}/bot-status`. Сверка с worker pool / in-memory процессом. `instance` без сырого token. `Cache-Control: no-store`.

**Auth:** `requireProjectAccess` — только свои/коллабораторские проекты (не IDOR по чужим tokenId).

Одиночный статус: `GET /api/tokens/{tokenId}/bot-status` (MCP: `db_bot_status`).

```bash
curl -s http://localhost:5000/api/projects/42/bot/statuses -b cookies.txt
```

**Operation ID:** `get_api_projects_id_bot_statuses_b754b8421736ad9d`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | ID проекта | `"42"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Статусы токенов проекта |
| 400 | Неверный ID проекта |
| 401 | Не авторизован |
| 403 | Нет доступа к проекту |

#### Пример ответа `200`

```json
{
  "statuses": [
    {
      "tokenId": 7,
      "status": "running",
      "instance": {
        "id": 1,
        "projectId": 42,
        "tokenId": 7,
        "status": "running",
        "processId": "worker_42",
        "startedAt": "2026-08-18T13:42:04.555Z",
        "stoppedAt": null,
        "errorMessage": null
      }
    },
    {
      "tokenId": 8,
      "status": "stopped",
      "instance": null
    }
  ]
}
```

### `POST` /api/projects/{id}/bot/stop

Остановить бота

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Остановка по обязательному `tokenId`. **Клиент/MCP:** `use-bot-mutations`, `db_stop_bot`.

```bash
curl -s -X POST -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"tokenId":7}' 'http://localhost:5000/api/projects/42/bot/stop'
```

**Operation ID:** `post_api_projects_id_bot_stop_4db7dda481c7fee4`

**Тело запроса:** `ProjectBotTokenBody`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `id` | path | да | ID проекта | `"42"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Остановлен |
| 400 | Нет tokenId |
| 401 | Нет session / PAT |
| 403 | Нет доступа / чужой tokenId |

#### Пример ответа `200`

```json
{
  "message": "Бот успешно остановлен"
}
```

### `GET` /api/projects/{projectId}/bot/data

Данные бота для диалогов

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Кэш профиля default-токена в формате, совместимом с bot_users (аватар/username для панели Database → диалоги).

**Клиент:** `use-bot-data`.

```bash
curl -s -b cookies.txt 'http://localhost:5000/api/projects/42/bot/data'
```

**Operation ID:** `get_api_projects_projectId_bot_data_581f50fad75146b5`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | ID проекта | `"42"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Профиль или null |
| 401 | Нет session / PAT |
| 403 | Нет доступа к проекту |

#### Пример ответа `200`

```json
{
  "id": "123456789",
  "userId": "123456789",
  "avatarUrl": "AgACAgIAAxkBAA",
  "userName": "my_support_bot",
  "firstName": "Support Bot",
  "isBot": true
}
```

### `GET` /api/projects/{projectId}/bot/info

Профиль бота (getMe)

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

Telegram getMe для токена проекта (`tokenId` или default). `photoUrl: true` — фото есть (клиент грузит через avatar proxy). Без токена: `{ hasToken: false }`.

Имя/описание менять через `PUT …/tokens/{tokenId}/bot-info`.

**Клиент:** `use-bot-queries` / карточки ботов.

```bash
curl -s -b cookies.txt 'http://localhost:5000/api/projects/42/bot/info?tokenId=7'
```

**Operation ID:** `get_api_projects_projectId_bot_info_d2b431d85ba79141`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | ID проекта | `"42"` |
| `tokenId` | query | нет | ID токена бота проекта | `"7"` |
| `Authorization` | header | нет | Authorization: Bearer mcp_… — PAT агента (альтернатива cookie) | `"Bearer mcp_xxxxxxxx"` |
| `connect.sid` | cookie | нет | Session cookie после login. Не нужна при Authorization: Bearer mcp_… | `"s%3Axxxx.yyyy"` |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | getMe или hasToken:false |
| 401 | Нет session / PAT |
| 403 | Нет доступа / чужой tokenId |

#### Пример ответа `200`

```json
{
  "id": 123456789,
  "is_bot": true,
  "first_name": "Support Bot",
  "username": "my_support_bot",
  "photoUrl": true,
  "tokenId": 7
}
```

### `GET` /api/projects/{projectId}/bot/launch-default

Прочитать способ запуска ботов

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_projectId_bot_launch_default_9149736fd1ca262e`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Прочитать способ запуска ботов |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `PUT` /api/projects/{projectId}/bot/launch-default

Изменить способ запуска ботов

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `put_api_projects_projectId_bot_launch_default_91fa36db6925ebb2`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Изменить способ запуска ботов |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `PUT` /api/projects/{projectId}/bot/launch-inheritance

Восстановить наследование настроек для выбранных ботов

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `put_api_projects_projectId_bot_launch_inheritance_8ade12d794683c45`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Восстановить наследование настроек для выбранных ботов |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `GET` /api/projects/{projectId}/bot/runtime-defaults

Прочитать параметры перезапуска и сна

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_projectId_bot_runtime_defaults_c85d91cbfb95f246`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Прочитать параметры перезапуска и сна |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `PUT` /api/projects/{projectId}/bot/runtime-defaults

Изменить параметры перезапуска и сна

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `put_api_projects_projectId_bot_runtime_defaults_64c4beb5022e8c4a`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Изменить параметры перезапуска и сна |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `GET` /api/projects/{projectId}/bot/setting-defaults

Прочитать общие настройки ботов

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_projectId_bot_setting_defaults_1aca37aa3fbcae7a`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Прочитать общие настройки ботов |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `PUT` /api/projects/{projectId}/bot/setting-defaults

Изменить общие настройки ботов

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `put_api_projects_projectId_bot_setting_defaults_7b015dcbea3c5ce5`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Изменить общие настройки ботов |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `GET` /api/projects/{projectId}/tokens/{tokenId}/reveal

Показать владельцу токен бота

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_projectId_tokens_tokenId_reveal_c8dcb2ce76565254`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `tokenId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Показать владельцу токен бота |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 500 | Запрос отклонён |

### `GET` /api/projects/{projectId}/tokens/{tokenId}/runtime-settings

Прочитать режим работы бота

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_projectId_tokens_tokenId_runtime_settings_14fe4b41414eea5a`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `tokenId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Прочитать режим работы бота |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `PUT` /api/projects/{projectId}/tokens/{tokenId}/runtime-settings

Изменить режим работы бота

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `put_api_projects_projectId_tokens_tokenId_runtime_settings_19a8231f36048f8f`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `tokenId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Изменить режим работы бота |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `GET` /api/projects/{projectId}/tokens/{tokenId}/webhook-secret/reveal

Показать владельцу секрет вебхука

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_projectId_tokens_tokenId_webhook_secret_reveal_5075e771029a56e0`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `tokenId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Показать владельцу секрет вебхука |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 500 | Запрос отклонён |
