# Узел `http_request` — HTTP запрос к внешнему API

Выполняет HTTP запрос к внешнему API и сохраняет ответ в переменную пользователя. После выполнения передаёт управление следующему узлу.

## Параметры

| Параметр | Тип | По умолчанию | Описание |
|---|---|---|---|
| `url` | string | — | URL запроса, поддерживает `{var_name}` и dot-notation `{obj.field}` |
| `method` | GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS/TRACE | `GET` | HTTP-метод исходящего запроса |
| `headers` | JSON string | — | Заголовки запроса |
| `body` | JSON string | — | Тело запроса (POST/PUT/PATCH) |
| `timeout` | number | `30` | Таймаут в секундах |
| `responseVariable` | string | `response` | Переменная для сохранения ответа |
| `statusVariable` | string | — | Переменная для HTTP статус кода |
| `autoTransitionTo` | string | — | ID следующего узла |

### Аутентификация

| Параметр | Тип | По умолчанию | Описание |
|---|---|---|---|
| `authType` | none/basic/bearer/header/query | `none` | Тип аутентификации |
| `authBearerToken` | string | — | Bearer токен (поддерживает `{переменные}` и ключи env бота) |
| `authBasicUsername` | string | — | Basic auth логин (поддерживает `{переменные}` и env) |
| `authBasicPassword` | string | — | Basic auth пароль (поддерживает `{переменные}` и env) |
| `authHeaderName` | string | — | Имя заголовка (header auth; поддерживает `{переменные}` и env) |
| `authHeaderValue` | string | — | Значение заголовка (header auth; поддерживает `{переменные}` и env) |
| `authQueryName` | string | — | Имя query параметра (query auth; поддерживает `{переменные}` и env) |
| `authQueryValue` | string | — | Значение query параметра (query auth; поддерживает `{переменные}` и env) |

### Дополнительные параметры

| Параметр | Тип | По умолчанию | Описание |
|---|---|---|---|
| `queryParams` | JSON string | — | Query параметры `[{key, value}]` |
| `bodyFormat` | json/form-urlencoded/raw | `json` | Формат тела запроса |
| `responseFormat` | autodetect/json/text/file/xml | `autodetect` | Формат ответа. `file` — сохраняет ответ как base64-объект `{type, data, mimeType, fileName}`. `xml` — парсит XML в dict/list |
| `ignoreHttpErrors` | boolean | `false` | Не падать при 4xx/5xx |
| `ignoreSsl` | boolean | `false` | Игнорировать SSL сертификат |
| `followRedirects` | boolean | `true` | Следовать редиректам |

## Примеры

### GET — получение погоды

```json
{
  "url": "https://api.weather.com/v1/current?city={city}",
  "method": "GET",
  "responseVariable": "weather_data"
}
```

### POST — регистрация пользователя

```json
{
  "url": "https://api.example.com/register",
  "method": "POST",
  "headers": "{\"Content-Type\": \"application/json\"}",
  "body": "{\"name\": \"{user_name}\", \"phone\": \"{phone}\"}",
  "responseVariable": "register_result",
  "statusVariable": "register_status"
}
```

### Bearer аутентификация

Токен можно задать литералом или через `{имя}` — из переменных сценария или **env бота** (вкладка Бот → переменные окружения у токена). Секрет не обязан лежать в тексте сценария.

```json
{
  "url": "https://api.example.com/me",
  "method": "GET",
  "authType": "bearer",
  "authBearerToken": "{API_TOKEN}",
  "responseVariable": "me_response"
}
```

Эквивалентно через заголовок: `headers` → `Authorization: Bearer {API_TOKEN}`. После изменения env нужен перезапуск бота.
### Basic аутентификация

```json
{
  "url": "https://api.example.com/secure",
  "method": "GET",
  "authType": "basic",
  "authBasicUsername": "admin",
  "authBasicPassword": "secret",
  "responseVariable": "secure_response"
}
```

### Query параметры

Бот добавляет табличные параметры перед фрагментом `#`, сохраняя исходные пары в URL. В режиме `fetch_all` следующие страницы используют фильтры и query-аутентификацию первого запроса. Для каждой следующей страницы бот заменяет все вхождения `limit` и `offset` текущими значениями пагинации.

Если пользователь привязал поле пути к переменной бота, генератор кодирует её значение внутри этого сегмента. Например, значение `A/B?x#y` займёт в пути место `A%2FB%3Fx%23y`. Двоеточие в значении сохраняется, в том числе в токене Telegram. В пакетном запросе это правило действует и для переменных текущего элемента вида `{item.code}`.

Если введённое значение образует целый сегмент `.` или `..`, бот запишет ошибку до отправки запроса. В пакетном режиме остальные элементы продолжат выполняться. Имена вроде `file.txt` и `.well-known` допустимы.

Для параметра пути `token` настройка `data.httpRequestPathTokenVariable` задаёт имя переменной сценария. Перед HTTP-вызовом бот сохраняет в памяти текущего пользователя исходное значение до кодирования URL. Пустое или неразрешённое значение очищает переменную. В пачке сохраняется общее значение отправляемых строк; пустая пачка, разные значения или незаполненная строка очищают переменную. Для глобального контекста с ID пользователя 0 эта запись отключена.

```json
{
  "url": "https://api.example.com/search",
  "method": "GET",
  "queryParams": "[{\"key\": \"q\", \"value\": \"test\"}, {\"key\": \"limit\", \"value\": \"10\"}]",
  "responseVariable": "search_response"
}
```

### Игнорировать SSL и редиректы

```json
{
  "url": "https://self-signed.example.com/api",
  "method": "GET",
  "ignoreSsl": true,
  "followRedirects": false,
  "responseVariable": "result"
}
```

### Получение файла (base64)

```json
{
  "url": "https://api.example.com/export/project.json",
  "method": "GET",
  "responseFormat": "file",
  "responseVariable": "export_file"
}
```

Ответ сохраняется в переменную `export_file` как объект:
```json
{
  "type": "file",
  "data": "base64...",
  "mimeType": "application/json",
  "fileName": "project.json"
}
```
Используй медиа-ноду с `{export_file}` для отправки файла пользователю.

### Получение XML (парсинг в dict)

```json
{
  "url": "https://cryptobar.cc/request-exportnewxml.xml?lang=ru",
  "method": "GET",
  "responseFormat": "xml",
  "responseVariable": "xml_rates",
  "responseJsonPath": "item.0.in",
  "responseExtractTo": "first_rate"
}
```

XML-ответ автоматически конвертируется в dict/list:
- Повторяющиеся теги (например `<item>`) становятся массивом
- Одиночные теги разворачиваются в значение

Пример XML:
```xml
<rates>
  <item><from>CARDRUB</from><to>USDTTRC20</to><in>95.15</in></item>
  <item><from>CARDRUB</from><to>BTC</to><in>7361848.17</in></item>
</rates>
```

Результат парсинга:
```json
{
  "item": [
    {"from": "CARDRUB", "to": "USDTTRC20", "in": "95.15"},
    {"from": "CARDRUB", "to": "BTC", "in": "7361848.17"}
  ]
}
```

После этого можно использовать `responseJsonPath: "item.0.in"` для извлечения курса.

В режиме `autodetect` XML также распознаётся автоматически по Content-Type или по `<?xml` в начале ответа.

## Подстановка переменных и env бота

Плейсхолдеры `{var_name}` подставляются в URL, заголовки, тело, query параметры и **поля Auth** (Bearer, Basic, Header, Query).

Словарь подстановки на рантайме:

1. База — `os.environ` (переменные из `.env` бота / вкладка Бот → env у токена). Переменные сервера туда не попадают, кроме `WORKER_ENV_PASSTHROUGH` (вне denylist)
2. Поверх — `user_data` и FSM (переменные сценария **перекрывают** одноимённые ключи env)

Поддерживается **dot-notation** для вложенных переменных: `{validate_response.result.first_name}`. Это позволяет обращаться к полям объектов, сохранённых в переменных предыдущих узлов.
### Пример с dot-notation в URL

```json
{
  "url": "https://api.example.com/users/{validate_response.result.user_id}/profile",
  "method": "GET",
  "responseVariable": "profile_data"
}
```

### Пример с dot-notation в теле запроса

```json
{
  "url": "https://api.example.com/update",
  "method": "POST",
  "body": "{\"first_name\": \"{validate_response.result.first_name}\", \"email\": \"{user.email}\"}",
  "responseVariable": "update_result"
}
```

## Обработка ошибок

При ошибке сети `_response_data` будет `None`, `_status_code` — `0`. Ошибка логируется через `logging.error`. При `ignoreHttpErrors: true` ошибки 4xx/5xx не прерывают выполнение.

## Извлечение по JSON-пути

Опциональная функция для извлечения вложенного значения из JSON-ответа по dot-notation пути.

### Параметры

| Параметр | Тип | По умолчанию | Описание |
|---|---|---|---|
| `responseJsonPath` | string | — | Путь для извлечения (поддерживает `{переменные}`) |
| `responseExtractTo` | string | — | Переменная куда сохранить извлечённое значение |

### Пример — извлечение курса из API обменника

```json
{
  "url": "https://swop.is/valuta.json",
  "method": "GET",
  "responseVariable": "r_exch",
  "responseJsonPath": "exchange.2.to.55",
  "responseExtractTo": "current_rate"
}
```

После выполнения:
- `r_exch` = весь JSON-ответ (как обычно)
- `current_rate` = `"82.70"` (извлечённое значение)

### Пример — динамический путь с переменными

```json
{
  "url": "{exchanger.url}",
  "method": "GET",
  "responseVariable": "r_exch",
  "responseJsonPath": "exchange.{exchanger.local_from}.to.{exchanger.local_to}.xr",
  "responseExtractTo": "current_rate"
}
```

Переменные в пути подставляются через `replace_variables_in_text` перед обходом объекта.

### Поведение

- Если путь не найден — переменная получает пустую строку `""`
- Если `responseJsonPath` пустой — извлечение не выполняется (обратная совместимость)
- Оба поля (`responseJsonPath` и `responseExtractTo`) должны быть заполнены для работы
- Поддерживает числовые индексы массивов: `items.0.name`
- Поддерживает фильтрацию массива: `items.?field=value&field2=value2.result`

### Фильтрация массива

Сегмент пути, начинающийся с `?`, ищет в массиве первый элемент, удовлетворяющий условиям:

```
item.?from=CARDRUB&to=USDTTRC20.in
```

Разбор:
1. `item` — получить поле `item` (массив)
2. `?from=CARDRUB&to=USDTTRC20` — найти элемент где `from == "CARDRUB"` И `to == "USDTTRC20"`
3. `in` — взять поле `in` из найденного элемента

### Пример — cryptobar.cc (XML → фильтрация)

```json
{
  "url": "https://cryptobar.cc/request-exportnewxml.xml?lang=ru",
  "method": "GET",
  "responseFormat": "xml",
  "responseVariable": "r_exch",
  "responseJsonPath": "item.?from={cb_from}&to={cb_to}.in",
  "responseExtractTo": "current_rate"
}
```

XML парсится в dict, затем фильтрация находит нужную пару по `from`/`to` и извлекает курс из поля `in`.

## Batch mode (параллельные запросы)

Batch-режим позволяет одному узлу `http_request` выполнить параллельные HTTP-запросы по массиву данных через `asyncio.gather`. Это решает проблему race conditions, возникающих при параллельных циклах.

### Параметры

| Параметр | Тип | По умолчанию | Описание |
|---|---|---|---|
| `enableBatch` | boolean | `false` | Включить batch-режим |
| `batchSource` | string | — | Переменная-источник с массивом (например `table.exchangers`) |
| `batchItemVar` | string | `item` | Имя переменной элемента массива |
| `batchResultVariable` | string | — | Переменная для сохранения массива результатов |
| `batchResultFields` | array | `[]` | Поля результата `[{key, value}]`. Значение `__extracted__` — результат JSON path извлечения |

### Как работает

1. Загружает массив из переменной `batchSource`
2. Для каждого элемента массива подготавливает локальные переменные (`item.field`)
3. Выполняет HTTP-запрос с подстановкой переменных из локального контекста
4. Извлекает значение по `responseJsonPath` (если задан)
5. Формирует объект результата из `batchResultFields`
6. Все запросы выполняются параллельно через `asyncio.gather`
7. Массив результатов сохраняется в `batchResultVariable`
8. Обычная логика одиночного запроса пропускается

### Пример — параллельный опрос обменников

```json
{
  "url": "{item.url}",
  "method": "GET",
  "responseJsonPath": "exchange.{item.local_from}.to.{item.local_to}.xr",
  "enableBatch": true,
  "batchSource": "table.exchangers",
  "batchItemVar": "item",
  "batchResultVariable": "batch_rates",
  "batchResultFields": [
    {"key": "name", "value": "{item.name}"},
    {"key": "rate", "value": "__extracted__"}
  ]
}
```

Если `table.exchangers` содержит:
```json
[
  {"name": "Exchange A", "url": "https://a.com/api", "local_from": "RUB", "local_to": "USDT"},
  {"name": "Exchange B", "url": "https://b.com/api", "local_from": "RUB", "local_to": "USDT"}
]
```

Результат в `batch_rates`:
```json
[
  {"name": "Exchange A", "rate": "92.50"},
  {"name": "Exchange B", "rate": "93.10"}
]
```
