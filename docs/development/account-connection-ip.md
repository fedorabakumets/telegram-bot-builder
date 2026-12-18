# IP сессии в данных подключения

Источник адреса — Telegram API `account.getAuthorizations`: используется единственная запись с `current=true` и корректным IPv4/IPv6 в поле `ip`. Telegram определяет это поле как **последний известный IP**; время проверки означает момент получения сведений, а не гарантированное время смены сетевого адреса.

Наличие поля в схеме не гарантирует непустую строку. Если Telegram не вернул IP, строка IP скрывается без сообщения «Telegram не сообщил IP». Это не означает, что само подключение не работает. Ошибка транспортного запроса и отсутствие активного соединения остаются отдельными состояниями.

Адрес относится к ключу авторизации. Если один ключ используется несколькими клиентами, это не отдельное измерение IP каждого процесса. Адрес Telegram DC, `proxy.host`, адрес браузера и внешний HTTP-сервис проверки IP не являются заменой этому источнику.

## Жизненный цикл

- Сохранённый `sessionVerified` не равен активному соединению брокера.
- Запрос сведений использует только существующий подключённый клиент. Он не вызывает создание клиента или повторное подключение.
- При отсутствии работающего клиента возвращается `inactive`, без сетевого запроса в Telegram.
- Сведения кратковременно кэшируются в памяти брокера. Отключение и смена конфигурации сбрасывают снимок; миграция БД и история IP не требуются.
- Кэш действует 30 секунд; кнопка обновления запрашивает новые сведения только у уже работающего клиента. Сетевой запрос не удерживает общую блокировку операций бота.
- Обновление не должно скрывать отзыв авторизации или общий FloodWait, нарушать ожидание активных операций при отключении либо порождать параллельное соединение.
- Существовавшая автозагрузка `/profile` при открытии холста удалена: этот маршрут мог подключить остановленный клиент. Получение полного профиля остаётся явным действием пользователя.

## Доступ и ответ

Публичный маршрут использует те же ограничения личного входа и принадлежности подтверждённой сессии, что выдача данных подключения. Ответ запрещено кэшировать промежуточным узлам или браузеру (`Cache-Control: private, no-store`).

Передаются только состояние, выбранный IP, время проверки и источник `telegram`. Полный список авторизаций, адреса остальных устройств, `authorization.hash`, ключи и параметры прокси в ответ не включаются. JSON маршрутов Telegram-аккаунтов исключён из обычного журнала ответов API.

На клиенте IP хранится только в состоянии выбранной карточки. После её смены или отключения прежние сведения убираются; поздний ответ предыдущего запроса игнорируется. Обновление списка аккаунтов не должно автоматически вызывать новый запрос каждые несколько секунд.

Строка загружает сведения при открытии. Если бот запущен позднее при уже открытой карточке, следует нажать «Обновить IP». Получение профиля остаётся отдельной явной операцией и может подключить сессию.

## Проверки реализации

13 декабря 2026 года выполнены адресные проверки:

```powershell
& '.\.venv-botcraft\Scripts\python.exe' -m unittest discover -s server/python -p 'test_telethon_broker_*.py'
npx vitest run --config server/routes/projectTelegramAccounts/vitest.config.ts server/routes/projectTelegramAccounts/account-connection-info.test.ts server/routes/projectTelegramAccounts/account-connection-info-routes.test.ts server/routes/projectTelegramAccounts/export-account-tdata.test.ts server/routes/projectTelegramAccounts/project-telegram-accounts-routes.test.ts
npx vitest run client/components/editor/bot/accounts/account-connection-ip.test.tsx client/components/editor/bot/accounts/account-connection-fields.test.tsx client/components/editor/bot/accounts/account-tdata-export.test.tsx client/components/editor/bot/accounts/account-profile-autoload.test.tsx client/components/editor/bot/accounts/account-removal-actions.test.tsx
npm run build:server
npm run build:client
```

Результат: 57 тестов Python, 52 теста API и 26 тестов интерфейса прошли. Обе сборки успешны. Клиентская сборка сохраняет предупреждения зависимости Zod, неоднозначного класса Tailwind и крупных чанков.

Локальный runtime штатно перезапущен после подтверждённого освобождения владения брокером. Новый внутренний маршрут для приостановленного аккаунта вернул `inactive`, не открывая сессию. В браузере проверены строка «IP по данным Telegram», кнопка «Обновить IP» и состояние «Подключение не активно». Получение реального IP активной авторизации в этой проверке не запускалось.

Локальная диагностика типов не проводилась: `getDiagnostics` недоступен. Полные проверки TypeScript не запускались. Для текущего коммита `5b45e98da6d7f4cc3dddeebcf1df58359b5ffc91` существующих CI-запусков не найдено.

Изменённые файлы:

- Интерфейс: `client/components/editor/bot/accounts/account-connection-fields.tsx`, `account-connection-ip.tsx`, `use-account-connection-ip.ts`, `BotAccountsWorkspace.tsx`.
- Тесты интерфейса: `account-connection-fields.test.tsx`, `account-connection-ip.test.tsx`, `account-profile-autoload.test.tsx`, `account-removal-actions.test.tsx` в том же каталоге.
- API: `server/bots/project-telegram-broker-client.ts`, `server/routes/projectTelegramAccounts/account-connection-info.ts`, `project-telegram-account-connection-routes.ts`.
- Тесты API: `server/routes/projectTelegramAccounts/account-connection-info.test.ts`, `account-connection-info-routes.test.ts`.
- Брокер: `server/python/telethon_account_broker.py`, `telethon_broker_clients.py`, `telethon_broker_admission.py`, `telethon_broker_connection_info.py`, `telethon_broker_connection_state.py`, `telethon_broker_http_connection.py`.
- Тесты брокера: `server/python/test_telethon_broker_connection_info.py`, `test_telethon_broker_connection_state.py`, `test_telethon_broker_connection_parallel.py`, `test_telethon_broker_connection_http.py`.
- Документация: `docs/interface/bot.md`, `docs/development/account-connection-ip.md`.

## Источники

- [Метод account.getAuthorizations](https://core.telegram.org/method/account.getAuthorizations).
- [Поля текущей авторизации и значение IP](https://core.telegram.org/constructor/authorization).
- [Ошибка параллельного использования ключа AUTH_KEY_DUPLICATED](https://core.telegram.org/api/errors#406-not-acceptable).
