# Совместимость экспорта с Telegram Desktop

Экспорт работает без подключения к Telegram и без сторонних библиотек конвертации. Ключ существующей StringSession переносится в локальное хранилище Desktop. API ID, API Hash и прокси в архив не записываются; данные карточки в БД не изменяются.

## Структура архива

После распаковки архива появляется папка `tdata` со следующими файлами.

```text
tdata/key_datas
tdata/D877F783D5D3EF8Cs
tdata/D877F783D5D3EF8C/maps
```

`maps` необходим: Desktop читает карту аккаунта до данных авторизации. Пустая карта шифруется тем же локальным ключом. Настройки, кэш медиа и прочие пользовательские данные не экспортируются.

## Формат

- Файлы имеют оболочку `TDF$`, версию приложения в little-endian и MD5 полезной нагрузки, её длины, версии и сигнатуры.
- Локальный ключ пароля: PBKDF2-HMAC-SHA512 от SHA512(salt + пароль UTF-8 + salt), соль 32 байта, результат 256 байт. Без пароля используется одна итерация, с паролем — 100000.
- Локальный блок: длина little-endian **вместе с четырьмя байтами длины**, данные и случайное заполнение до 16 байт. Ключ сообщения — первые 16 байт SHA1 всего блока с заполнением. AES-IGE использует локальную derivation MTProto 1 с `x=8`.
- `key_datas`: три QByteArray (соль, зашифрованный локальный ключ, зашифрованные индексы аккаунтов). Для одного аккаунта информация содержит три int32: количество 1, индекс 0, активный индекс 0. Этот прежний формат Desktop поддерживается современным читателем.
- Имя аккаунта определяется MD5 строки `data`: первые восемь байт с младшей тетрадой впереди, в верхнем регистре. Безопасный файл имеет суффикс `s`.
- Файл аккаунта содержит зашифрованный QByteArray. Внутри — блок `dbiMtpAuthorization` (`0x4B`) и QByteArray авторизации. Авторизация содержит широкую метку из восьми `FF`, uint64 пользователя, основной DC, список сырых 256-байтных ключей и пустой список ключей на удаление.
- `maps`: пустые QByteArray соли и ключа, затем QByteArray зашифрованной пустой карты.

Первоначальная реализация использовала несовместимые SHA256, длину без префикса, другое имя и собственную структуру авторизации. Такие архивы необходимо экспортировать заново. Взаимное чтение двумя собственными модулями не считается достаточным доказательством совместимости.

## Источники и проверки

Структуры сверены с официальными исходниками Telegram Desktop на коммите `dfb6feeb3d4fcfd7f956c89ab9b2519ae01eeea3`:

- [Локальное шифрование, TDF и безопасные имена](https://github.com/telegramdesktop/tdesktop/blob/dfb6feeb3d4fcfd7f956c89ab9b2519ae01eeea3/Telegram/SourceFiles/storage/details/storage_file_utilities.cpp).
- [Информация об аккаунтах и чтение key_datas](https://github.com/telegramdesktop/tdesktop/blob/dfb6feeb3d4fcfd7f956c89ab9b2519ae01eeea3/Telegram/SourceFiles/storage/storage_domain.cpp).
- [Чтение карты и блока авторизации](https://github.com/telegramdesktop/tdesktop/blob/dfb6feeb3d4fcfd7f956c89ab9b2519ae01eeea3/Telegram/SourceFiles/storage/storage_account.cpp).
- [Сериализация авторизации](https://github.com/telegramdesktop/tdesktop/blob/dfb6feeb3d4fcfd7f956c89ab9b2519ae01eeea3/Telegram/SourceFiles/main/main_account.cpp).

Адресные Python-тесты проверяют независимое расшифрование и структуры Desktop, карту, пароли, повреждения, IPv4/IPv6 StringSession и round-trip импорта. Node-тест проверяет настоящий запуск Python через stdin/stdout. Синтетический ключ доказывает читаемость локального формата, но не действительность авторизации на серверах Telegram.

## Результат проверки 13 декабря 2026 года

Установленный Telegram Desktop 7.5.3.0 запущен с синтетическим ключом в отдельном рабочем каталоге. Журнал подтвердил чтение зашифрованных карты и MTP-данных и строку `MTP Info: read keys, current: 1, to destroy: 0`. После разбора клиент получил ожидаемый сетевой отказ для вымышленного ключа. Тестовый процесс остановлен; существующий процесс Telegram и настоящая папка пользователя не изменялись. Это подтверждает разбор формата настоящим приложением, а не только собственными функциями импорта.

Проверки:

```powershell
python -m unittest discover -s server/python -p test_tdata*.py
npx vitest run client/components/editor/bot/accounts/read-tdata-folder.test.ts client/components/editor/bot/accounts/account-tdata-export.test.tsx client/components/editor/bot/accounts/account-connection-fields.test.tsx lib/bot-tools/project-telegram-account-tdata-import.test.ts
npx vitest run --config server/routes/projectTelegramAccounts/vitest.config.ts server/routes/projectTelegramAccounts/export-account-tdata.test.ts server/routes/projectTelegramAccounts/tdata-export-process.test.ts server/routes/projectTelegramAccounts/project-telegram-accounts-routes.test.ts
npm run build:server
npm run build:client
```

Python — 15 тестов, Vitest — 41 тест: все прошли. Сборки сервера и клиента успешны; клиентская сборка сообщает предупреждения об аннотации зависимости, неоднозначном классе Tailwind и размере чанков.

Локальная диагностика типов не проводилась: `getDiagnostics` недоступен. Полные проверки TypeScript не запускались. Для текущего коммита `5b45e98da6d7f4cc3dddeebcf1df58359b5ffc91` существующих CI-запусков не найдено.

Изменённые в рамках исправления файлы:

- `server/python/tdata_crypto.py`, `tdata_export.py`, `tdata_session.py`, новый `tdata_read_auth.py`.
- `server/python/test_tdata_crypto.py`, `test_tdata_desktop_format.py`, `test_tdata_desktop_import.py`, `test_tdata_export.py`.
- `server/bots/project-telegram-accounts/tdata-import.ts`, `tdata-export.ts`.
- `server/routes/projectTelegramAccounts/tdata-export-process.test.ts`.
- `client/components/editor/bot/accounts/read-tdata-folder.ts`, `read-tdata-folder.test.ts`.
- `docs/interface/bot.md`, `docs/development/tdata-format.md`.
