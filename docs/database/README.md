# Tables

| Name | Columns | Comment |
|------|---------|---------|
| [agent_connections](./agent_connections.md) | 6 | Связь агента с профилем; отключение запрещает повторную автоматическую выдачу PAT. |
| [agent_tokens](./agent_tokens.md) | 11 | Таблица персональных токенов агента. Сам секрет НЕ хранится — только его sha-256 хеш. Токен несёт личность владельца, поэтому внешний клиент (MCP-сервер) работает только со своими проектами. |
| [app_settings](./app_settings.md) | 3 | Таблица настроек приложения в формате ключ-значение. Используется для хранения глобальных параметров конфигурации, например флага завершения мастера первоначальной настройки. [CI test] проверка автосинка docs/database. |
| [bot_builds](./bot_builds.md) | 11 | Сборка бота: сжатый сгенерированный `.py` лежит в хранилище (local/S3), здесь — только метаданные. Одна сборка на пару (токен, отпечаток). |
| [bot_env_variables](./bot_env_variables.md) | 7 | Таблица пользовательских переменных окружения бота Хранит кастомные key=value переменные, привязанные к конкретному токену |
| [bot_groups](./bot_groups.md) | 25 | Таблица групп бота |
| [bot_instances](./bot_instances.md) | 16 | Таблица запущенных экземпляров ботов  ВАЖНО: После изменения этой схемы необходимо применить миграцию к базе данных! |
| [bot_launch_history](./bot_launch_history.md) | 8 | Таблица истории запусков ботов — накапливает все запуски |
| [bot_logs](./bot_logs.md) | 7 | Таблица логов ботов — хранит строки вывода stdout/stderr/status |
| [bot_message_media](./bot_message_media.md) | 6 | Таблица связи сообщений с медиафайлами |
| [bot_messages](./bot_messages.md) | 13 | Таблица истории сообщений между ботом и пользователями |
| [bot_projects](./bot_projects.md) | 24 | Таблица проектов ботов |
| [bot_table_columns](./bot_table_columns.md) | 5 | Таблица bot_table_columns — колонки пользовательской таблицы |
| [bot_table_rows](./bot_table_rows.md) | 4 | Таблица bot_table_rows — строки пользовательской таблицы (данные в JSONB) |
| [bot_tables](./bot_tables.md) | 4 | Таблица bot_tables — пользовательские таблицы проекта |
| [bot_templates](./bot_templates.md) | 28 | Таблица сценариев ботов |
| [bot_tokens](./bot_tokens.md) | 45 | Таблица токенов ботов |
| [bot_users](./bot_users.md) | 20 | Таблица пользователей бота |
| [broadcast_campaigns](./broadcast_campaigns.md) | 19 | Таблица кампаний рассылок — одна запись на «большую рассылку», дочерние записи хранятся в broadcasts с ссылкой campaign_id |
| [broadcast_results](./broadcast_results.md) | 7 | Таблица результатов рассылки — по одной записи на каждого получателя |
| [broadcasts](./broadcasts.md) | 20 | Таблица рассылок — хранит задания на массовую отправку сообщений. Рассылка может быть дочерней записью кампании («большой рассылки») — тогда заполнен campaignId |
| [chat_access_check_jobs](./chat_access_check_jobs.md) | 13 | Фоновая сверка доступности личных диалогов одного бота. |
| [chat_access](./chat_access.md) | 5 | Последняя проверка конкретного чата выбранным ботом. |
| [group_members](./group_members.md) | 18 | Таблица участников групп |
| [media_file_tokens](./media_file_tokens.md) | 5 | Таблица file_id медиафайла по токенам ботов (денормализация fileIdsByToken). Уникальность пары (медиафайл, токен) гарантирует один file_id на бота. |
| [media_files](./media_files.md) | 21 | Таблица медиафайлов |
| [message_activity_daily](./message_activity_daily.md) | 5 | Дневные счётчики входящих/исходящих сообщений. Увеличиваются при записи сообщения; удаление из bot_messages их не уменьшает. |
| [project_collaborators](./project_collaborators.md) | 4 | Таблица коллабораторов проекта. Хранит связи между проектами и пользователями, имеющими доступ к ним. |
| [project_versions](./project_versions.md) | 15 | Таблица версий проектов — хранит снимки данных проекта (BotDataWithSheets) |
| [storage_configs](./storage_configs.md) | 8 | Таблица реестра хранилищ: несколько S3 (разные бакеты/endpoint'ы/креды) и несколько локальных папок. Одно хранилище помечено активным для новых загрузок; читать можно из всех. |
| [support_attachments](./support_attachments.md) | 8 | Картинка, приложенная к сообщению поддержки. Файл лежит в активном хранилище, не в media_files проекта. |
| [support_messages](./support_messages.md) | 7 | Сообщение в диалоге поддержки |
| [support_threads](./support_threads.md) | 8 | Диалог поддержки: ровно один на пользователя платформы |
| [telegram_users](./telegram_users.md) | 8 | Таблица аутентифицированных пользователей Telegram |
| [user_project_archives](./user_project_archives.md) | 3 | Личный архив проектов: каждый пользователь может скрыть проект только у себя. |
| [user_telegram_settings](./user_telegram_settings.md) | 9 | Таблица пользовательских настроек для Telegram Client API |
| [project_api_collections](./project_api_collections.md) | 12 | Удаление проекта также удаляет все его коллекции. |
| [project_telegram_account_bots](./project_telegram_account_bots.md) | 3 | Связь нескольких ботов с одним аккаунтом внутри проекта. |
| [project_telegram_accounts](./project_telegram_accounts.md) | 15 | Telegram-аккаунты, принадлежащие проекту. |
| [worker_processes](./worker_processes.md) | 8 | Таблица процессов воркеров — мониторинг Python worker pool |

---

## ER Diagram

```mermaid
erDiagram
    agent_connections }o--|| telegram_users : "owner_id"
    agent_tokens }o--o| agent_connections : "connection_id"
    agent_tokens }o--|| telegram_users : "owner_id"
    bot_builds }o--|| bot_projects : "project_id"
    bot_builds }o--|| bot_tokens : "token_id"
    bot_env_variables }o--|| bot_tokens : "token_id"
    bot_groups }o--|| bot_projects : "project_id"
    bot_groups }o--o| bot_tokens : "token_id"
    bot_instances }o--|| bot_projects : "project_id"
    bot_instances }o--|| bot_tokens : "token_id"
    bot_launch_history }o--|| bot_projects : "project_id"
    bot_launch_history }o--|| bot_tokens : "token_id"
    bot_logs }o--|| bot_projects : "project_id"
    bot_logs }o--|| bot_tokens : "token_id"
    bot_logs }o--o| bot_launch_history : "launch_id"
    bot_message_media }o--|| bot_messages : "message_id"
    bot_message_media }o--|| media_files : "media_file_id"
    bot_messages }o--|| bot_projects : "project_id"
    bot_messages }o--o| media_files : "primary_media_id"
    bot_projects }o--o| telegram_users : "owner_id"
    bot_table_columns }o--|| bot_tables : "table_id"
    bot_table_rows }o--|| bot_tables : "table_id"
    bot_tables }o--|| bot_projects : "project_id"
    bot_templates }o--o| telegram_users : "owner_id"
    bot_tokens }o--|| bot_projects : "project_id"
    bot_tokens }o--o| telegram_users : "owner_id"
    broadcast_campaigns }o--|| bot_projects : "project_id"
    broadcast_results }o--|| broadcasts : "broadcast_id"
    broadcasts }o--|| bot_projects : "project_id"
    broadcasts }o--o| broadcast_campaigns : "campaign_id"
    chat_access_check_jobs }o--|| bot_projects : "project_id"
    chat_access_check_jobs }o--|| bot_tokens : "token_id"
    chat_access }o--|| bot_projects : "project_id"
    chat_access }o--|| bot_tokens : "token_id"
    group_members }o--|| bot_groups : "group_id"
    media_file_tokens }o--|| media_files : "media_file_id"
    media_file_tokens }o--|| bot_tokens : "token_id"
    media_files }o--|| bot_projects : "project_id"
    media_files }o--o| media_files : "thumbnail_media_id"
    media_files }o--o| telegram_users : "uploaded_by"
    media_files }o--o| storage_configs : "storage_config_id"
    message_activity_daily }o--|| bot_projects : "project_id"
    project_collaborators }o--|| bot_projects : "project_id"
    project_collaborators }o--|| telegram_users : "user_id"
    project_collaborators }o--o| telegram_users : "invited_by"
    project_versions }o--|| bot_projects : "project_id"
    project_versions }o--o| telegram_users : "author_id"
    support_attachments }o--|| support_messages : "message_id"
    support_messages }o--|| support_threads : "thread_id"
    support_threads }o--|| telegram_users : "user_id"
    user_project_archives }o--|| telegram_users : "user_id"
    user_project_archives }o--|| bot_projects : "project_id"
    project_api_collections }o--|| bot_projects : "project_id"
    project_telegram_account_bots }o--|| project_telegram_accounts : "project_id, account_id"
    project_telegram_account_bots }o--|| bot_tokens : "project_id, bot_token_id"
    project_telegram_accounts }o--|| bot_projects : "project_id"
```
