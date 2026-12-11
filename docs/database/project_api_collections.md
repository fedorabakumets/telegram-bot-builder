# project_api_collections

## project_api_collections

Удаление проекта также удаляет все его коллекции.

### Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
|------|------|---------|----------|----------|---------|---------|
| **id** | uuid | - | NO | - | - | Идентификатор записи внутри каталога. |
| project_id | integer | - | NO | - | [bot_projects.id](./bot_projects.md) | Владелец ресурса на уровне проекта. |
| fingerprint | text | - | NO | - | - | Отпечаток файла для защиты от повторной вставки. |
| title | text | - | NO | - | - | Имя из описания API. |
| api_version | text | - | NO | - | - | Версия описываемого сервиса. |
| openapi_version | text | - | NO | - | - | Версия спецификации OpenAPI. |
| operation_count | integer | - | NO | - | - | Число распознанных операций. |
| servers | jsonb | - | NO | - | - | Шаблоны адресов серверов. |
| warnings | jsonb | - | NO | - | - | Предупреждения, доступные в предпросмотре. |
| operations | jsonb | - | NO | - | - | Вычисленные операции для показа в каталоге. |
| document | jsonb | - | NO | - | - | Документ для переноса вместе с проектом после очистки. |
| created_at | timestamp with time zone | `now()` | NO | - | - | Время создания коллекции. |

### Constraints

| Name | Type | Definition |
|------|------|------------|
| project_api_collections_fingerprint | UNIQUE | (project_id, fingerprint) |
| fk_project_id_bot_projects | FOREIGN KEY | (project_id) → bot_projects(id) |

### Relations

| Parent | Child | Type |
|--------|-------|------|
| [bot_projects.id](./bot_projects.md) | **[project_api_collections.project_id](./project_api_collections.md)** | Many to One |
