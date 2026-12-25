# telegram-accounts

Эндпоинтов: **36**

### `GET` /api/projects/{projectId}/telegram-accounts

Получить аккаунты проекта

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_projectId_telegram_accounts_2260e9bc713dc5a8`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Получить аккаунты проекта |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts

Создать аккаунт проекта

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_ea1d3b6f18dd6fc9`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 201 | Создать аккаунт проекта |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `DELETE` /api/projects/{projectId}/telegram-accounts/{accountId}

Удалить отключённый аккаунт

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `delete_api_projects_projectId_telegram_accounts_accountId_e547f94e7498b727`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Удалить отключённый аккаунт |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/auth/send-code

Запросить код входа

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_auth_send_code_287a43f051ddcf28`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Запросить код входа |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/auth/sign-in

Подтвердить код входа

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_auth_sign_in_98872bf61ff86816`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Подтвердить код входа |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/auth/sign-in-2fa

Завершить двухэтапный вход

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_auth_sign_in_2fa_ef7494fdf6db11aa`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Завершить двухэтапный вход |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/auth/verify

Проверить сессию

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_auth_verify_4cf8284d5f77a1d6`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Проверить сессию |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/authorizations

Получить сеансы Telegram

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_authorizations_effd1b80ae6ee1f6`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Получить сеансы Telegram |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |
| 502 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/authorizations/revoke

Завершить выбранные сеансы

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_authorizations_revoke_f73cc5a49a423fb4`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Завершить выбранные сеансы |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |
| 502 | Запрос отклонён |

### `PUT` /api/projects/{projectId}/telegram-accounts/{accountId}/bots

Привязать ботов

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `put_api_projects_projectId_telegram_accounts_accountId_bots_f8a25d3423ca418c`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Привязать ботов |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/connection-info

Проверить адрес подключения

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_connection_info_6ef64e4deac79e6d`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Проверить адрес подключения |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |
| 502 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/delete

Удалить аккаунт вместе с сессией

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_delete_6f10234fe22d8dc5`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Удалить аккаунт вместе с сессией |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |
| 503 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/disconnect

Отключить аккаунт

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_disconnect_353795d950edc2df`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Отключить аккаунт |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |
| 503 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/export-tdata

Выгрузить архив tdata

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_export_tdata_6a34c3cc6e8fe93e`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Выгрузить архив tdata |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/import

Импортировать сессию

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_import_33051bccd42ab004`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Импортировать сессию |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/pause

Приостановить аккаунт

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_pause_b8274e86897cc76a`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Приостановить аккаунт |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/profile

Получить профиль Telegram

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_profile_c294fe5acd027909`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Получить профиль Telegram |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `GET` /api/projects/{projectId}/telegram-accounts/{accountId}/proxies

Получить прокси аккаунта

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_projectId_telegram_accounts_accountId_proxies_51ef66bd78418da0`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Получить прокси аккаунта |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/proxies

Добавить прокси аккаунта

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_proxies_18daed21b3f6cea4`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 201 | Добавить прокси аккаунта |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `DELETE` /api/projects/{projectId}/telegram-accounts/{accountId}/proxies/{proxyId}

Удалить прокси аккаунта

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `delete_api_projects_projectId_telegram_accounts_accountId_proxies_proxyId_d10b375f5e5175e4`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |
| `proxyId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Удалить прокси аккаунта |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/proxies/{proxyId}/select

Выбрать прокси аккаунта

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_proxies_proxyId_select_c3fef95f1e40cdb1`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |
| `proxyId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Выбрать прокси аккаунта |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `PUT` /api/projects/{projectId}/telegram-accounts/{accountId}/proxies/from-catalog

Установить прокси из каталога

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `put_api_projects_projectId_telegram_accounts_accountId_proxies_from_catalog_c484484b180dc2c5`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Установить прокси из каталога |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `PUT` /api/projects/{projectId}/telegram-accounts/{accountId}/proxy

Заменить или отключить прокси

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `put_api_projects_projectId_telegram_accounts_accountId_proxy_e18db83915ff6154`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Заменить или отключить прокси |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `GET` /api/projects/{projectId}/telegram-accounts/{accountId}/proxy-country

Определить страну прокси

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_projectId_telegram_accounts_accountId_proxy_country_e15a2bd37da91571`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Определить страну прокси |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/proxy/check-connection

Проверить соединение с прокси

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_proxy_check_connection_7fa492c7bc5a6bbf`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Проверить соединение с прокси |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/proxy/test

Проверить публичный адрес без подключения

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_proxy_test_47114c3af47e4ecf`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Проверить публичный адрес без подключения |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/resume

Возобновить работу аккаунта

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_resume_26925507408146bd`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Возобновить работу аккаунта |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/reveal

Показать владельцу одно поле подключения

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_reveal_f8bdb54bfc9f9ae4`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Показать владельцу одно поле подключения |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/{accountId}/spam-check

Проверить ограничения через SpamBot

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_accountId_spam_check_c397ed370f5196ab`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `accountId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Проверить ограничения через SpamBot |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/migration/apply

Выполнить перенос

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_migration_apply_5aa95e0be9222f37`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Выполнить перенос |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `GET` /api/projects/{projectId}/telegram-accounts/migration/operations

Получить операции переноса

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_projectId_telegram_accounts_migration_operations_ef9b973b3c5ab69e`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Получить операции переноса |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 500 | Запрос отклонён |

### `GET` /api/projects/{projectId}/telegram-accounts/migration/preview

Просмотреть план переноса

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_projectId_telegram_accounts_migration_preview_22ab3c72be3f2f98`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Просмотреть план переноса |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/migration/rollback

Откатить перенос

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_migration_rollback_91dcf2d5818889c9`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Откатить перенос |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `GET` /api/projects/{projectId}/telegram-accounts/proxy-catalog

Получить каталог прокси

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `get_api_projects_projectId_telegram_accounts_proxy_catalog_3639d8d7cea07165`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Получить каталог прокси |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 500 | Запрос отклонён |

### `POST` /api/projects/{projectId}/telegram-accounts/proxy-catalog

Добавить прокси в каталог

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `post_api_projects_projectId_telegram_accounts_proxy_catalog_f17e3d5456e42fbf`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 201 | Добавить прокси в каталог |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |

### `DELETE` /api/projects/{projectId}/telegram-accounts/proxy-catalog/{proxyId}

Удалить прокси из каталога

**Авторизация:** Cookie (`connect.sid`) или Bearer PAT

**Operation ID:** `delete_api_projects_projectId_telegram_accounts_proxy_catalog_proxyId_407012964af73a64`

#### Параметры

| Имя | In | Обязательный | Описание | Пример |
|-----|-----|--------------|----------|--------|
| `projectId` | path | да | — | — |
| `proxyId` | path | да | — | — |

#### Ответы

| Код | Описание |
|-----|----------|
| 200 | Удалить прокси из каталога |
| 400 | Запрос отклонён |
| 401 | Запрос отклонён |
| 403 | Запрос отклонён |
| 404 | Запрос отклонён |
| 409 | Запрос отклонён |
| 429 | Запрос отклонён |
| 500 | Запрос отклонён |
