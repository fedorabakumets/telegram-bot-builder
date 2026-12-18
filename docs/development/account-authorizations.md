# Просмотр и завершение сеансов Telegram

В карточке подтверждённого аккаунта добавлен блок «Сеансы Telegram». Загрузка выполняется только по кнопке. Текущая авторизация показана отдельно, остальные свёрнуты в список устройств. Не заполненные Telegram поля, в том числе IP, не отображаются.

Источник — [account.getAuthorizations](https://core.telegram.org/method/account.getAuthorizations). Поле [authorization.ip](https://core.telegram.org/constructor/authorization) предусмотрено схемой как последний известный IP, однако в ответе может находиться пустая строка. Нельзя считать отсутствие IP ошибкой или подставлять IP компьютера, DC либо настроенного прокси.

## Контракт и безопасность

- `POST /api/projects/:projectId/telegram-accounts/:accountId/authorizations`, тело `{refresh?: boolean}`.
- Требуются личный вход владельца проекта и подтверждённая сессия аккаунта в этом проекте. Telegram ID подключённого аккаунта может отличаться от ID владельца конструктора. Проверка выполняется без расшифровки ключа; принадлежность проекта, защита от межсайтовых запросов и запрет агентского доступа сохраняются. Выдача секретов использует отдельную, более строгую проверку.
- Брокер использует исключительно уже активный клиент. Открытие блока и чтение списка не подключают остановленную сессию.
- Возвращаются устройство, приложение, платформа, страна, регион, IP при наличии, даты и признак текущей авторизации. Для другого устройства передаётся непрозрачный идентификатор HMAC, привязанный к карточке и процессу брокера. У текущего он отсутствует. Ключи и исходные хеши Telegram не передаются.
- Ответ имеет `Cache-Control: private, no-store`; данные остаются только в памяти выбранной карточки и очищаются при переключении.
- Кэш брокера действует 30 секунд и сбрасывается при закрытии клиента. Ручное обновление обходит кэш; параллельные операции бота не ждут сетевого чтения списка.
- Выдаётся до 256 записей с полным счётчиком; текущие записи идут первыми. Это ограничение защищает объём ответа, не меняя авторизации аккаунта.

## Завершение с подтверждением

`POST /api/projects/:projectId/telegram-accounts/:accountId/authorizations/revoke` принимает строго одно из тел:

```json
{"scope":"one","sessionId":"непрозрачный идентификатор из списка","confirm":true}
```

```json
{"scope":"all","confirm":true}
```

Доступ ограничен тем же личным владельцем. Перед отправкой Telegram-запроса брокер заново читает авторизации и проверяет выбранный идентификатор. Текущая авторизация не может быть завершена отдельным действием. Массовое действие использует штатный [auth.resetAuthorizations](https://core.telegram.org/method/auth.resetAuthorizations), сохраняющий текущую авторизацию; отдельное — [account.resetAuthorization](https://core.telegram.org/method/account.resetAuthorization).

Подтверждение показывает устройство, приложение и даты для различения одинаковых моделей. Массовое подтверждение явно предупреждает о новом входе на всех остальных устройствах. Без `confirm: true` действие отклоняется. Повторное нажатие заблокировано, автоматических сетевых повторов нет. При неопределённом результате следует перечитать список перед повтором.

Telegram запрещает отзыв других авторизаций, если текущему входу менее 24 часов (`FRESH_RESET_AUTHORISATION_FORBIDDEN`). Интерфейс показывает это ограничение без ложного сообщения об успехе. Устаревший идентификатор после перезапуска брокера либо исчезновения сеанса требует обновить список. Кэши сбрасываются после попытки изменения.

Реализация добавлена в `telethon_broker_authorization_ids.py`, `telethon_broker_revoke_authorizations.py`, `telethon_broker_http_revoke.py`, `revoke-account-authorizations.ts`, `use-session-termination.ts`, `session-termination-dialog.tsx`; кнопки подключены в карточках и общем блоке сеансов.

## Файлы

- Интерфейс: `client/components/editor/bot/accounts/account-sessions.tsx`, `account-session-card.tsx`, `account-session-types.ts`, `use-account-sessions.ts`, подключение в `account-detail-panel.tsx`.
- Скрытие пустого IP: `account-connection-ip.tsx` и его тест.
- API: `server/routes/projectTelegramAccounts/account-authorizations.ts`, регистрация в `project-telegram-account-connection-routes.ts`, операция транспорта в `server/bots/project-telegram-broker-client.ts`.
- Python: `telethon_broker_authorizations.py`; повторно используется общий active-only механизм `telethon_broker_connection_state.py` и HTTP-проверки `telethon_broker_http_connection.py`; регистрация в `telethon_account_broker.py`, очистка кэша в `telethon_broker_clients.py`.
- Тесты: `test_telethon_broker_authorizations.py`, `account-authorizations.test.ts`, `account-connection-info-routes.test.ts`, `account-sessions.test.tsx`, `account-connection-ip.test.tsx`.

## Проверки 13 декабря 2026 года

```powershell
& '.\.venv-botcraft\Scripts\python.exe' -m unittest discover -s server/python -p 'test_telethon_broker_*.py'
npx vitest run --config server/routes/projectTelegramAccounts/vitest.config.ts server/routes/projectTelegramAccounts/account-authorizations.test.ts server/routes/projectTelegramAccounts/account-connection-info.test.ts server/routes/projectTelegramAccounts/account-connection-info-routes.test.ts server/routes/projectTelegramAccounts/project-telegram-accounts-routes.test.ts
npx vitest run client/components/editor/bot/accounts/account-sessions.test.tsx client/components/editor/bot/accounts/account-connection-ip.test.tsx client/components/editor/bot/accounts/account-profile-autoload.test.tsx client/components/editor/bot/accounts/account-removal-actions.test.tsx
npm run build:server
npm run build:client
```

Прошли 60 тестов Python, 53 теста API и 26 тестов интерфейса. Обе сборки успешны. В браузере проверена настоящая карточка: 35 сеансов, текущий PC 64bit / Estonia отдельно, 34 других устройства свёрнуты. Пустая строка IP и сообщение об отсутствии IP не отображаются.

Runtime штатно обновлён после освобождения владельца брокера. Сначала новый маршрут вернул `inactive`, затем восстановлено существовавшее до перезапуска соединение и прочитан список. Авторизации не завершались и сохранённые реквизиты не менялись.

`getDiagnostics` недоступен, локальная диагностика типов не проводилась. Полные проверки TypeScript не запускались. Для текущего коммита `5b45e98da6d7f4cc3dddeebcf1df58359b5ffc91` ранее проверенные CI-запуски отсутствуют.

## Проверки завершения сеансов

```powershell
& '.\.venv-botcraft\Scripts\python.exe' -X utf8 -m unittest discover -s server/python -p 'test_telethon_broker_*.py'
npx vitest run --config server/routes/projectTelegramAccounts/vitest.config.ts server/routes/projectTelegramAccounts/revoke-account-authorizations.test.ts server/routes/projectTelegramAccounts/account-authorizations.test.ts server/routes/projectTelegramAccounts/account-connection-info.test.ts server/routes/projectTelegramAccounts/account-connection-info-routes.test.ts server/routes/projectTelegramAccounts/project-telegram-accounts-routes.test.ts server/routes/projectTelegramAccounts/export-account-tdata.test.ts
npx vitest run client/components/editor/bot/accounts/session-termination.test.tsx client/components/editor/bot/accounts/account-sessions.test.tsx client/components/editor/bot/accounts/account-connection-ip.test.tsx client/components/editor/bot/accounts/account-profile-autoload.test.tsx client/components/editor/bot/accounts/account-removal-actions.test.tsx client/components/editor/bot/accounts/account-connection-fields.test.tsx client/components/editor/bot/accounts/account-tdata-export.test.tsx
```

Прошли 67 тестов Python, 64 теста API и 34 теста интерфейса. Обе сборки успешны. В браузере проверены 34 отдельные кнопки, массовое подтверждение, подтверждение конкретного устройства и отмена. Настоящие операции отзыва не выполнялись; список сохранил 35 авторизаций. Локальный runtime обновлён штатно с сохранением прежнего подключения.
