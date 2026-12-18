/**
 * @fileoverview Схема узла бота
 * @module shared/schema/tables/node-schema
 */

import { z } from "zod";
import { HTTP_REQUEST_METHODS } from "../../api-collections/types";
import { isHttpTokenVariableName } from "../../http-path-token-variable";
import { MAX_KEYBOARD_COLUMNS } from "../../keyboard-layout-limits";
import { assignmentSchema } from "./assignment-schema";
import { dynamicButtonAfterClickSchema } from "./dynamic-button-after-click";
import { botTableFields } from "./bot-table-fields";
import { buttonSchema } from "./button-schema";
import { conditionBranchSchema } from "./condition-branch-schema";
import { nodeUserbotFields } from "./node-userbot-fields";

const forwardMessageTargetRecipientSchema = z.object({
  /** Уникальный ID получателя внутри узла */
  id: z.string(),
  /** Источник ID чата назначения: "manual", "variable", "admin_ids" */
  targetChatIdSource: z.enum(['manual', 'variable', 'admin_ids']).default('manual'),
  /** ID или username чата */
  targetChatId: z.string().optional(),
  /** Имя переменной с ID чата */
  targetChatVariableName: z.string().optional(),
  /** Тип получателя: "user" — пользователь, "group" — группа или канал */
  targetChatType: z.enum(['user', 'group']).optional(),
  /** ID топика (message_thread_id) для форум-групп */
  targetThreadId: z.string().optional(),
});

const dynamicButtonsSchema = z.preprocess((value) => {
  if (!value || typeof value !== 'object') {
    return value;
  }

  const config = value as Record<string, unknown>;
  return {
    ...config,
    sourceVariable: typeof config.sourceVariable === 'string' ? config.sourceVariable : config.variable,
    arrayPath: typeof config.arrayPath === 'string' ? config.arrayPath : config.arrayField,
    textTemplate: typeof config.textTemplate === 'string' ? config.textTemplate : config.textField,
    callbackTemplate: typeof config.callbackTemplate === 'string' ? config.callbackTemplate : config.callbackField,
  };
}, z.object({
  /** Имя переменной с HTTP-ответом */
  sourceVariable: z.string().default(''),
  /** Путь к массиву внутри ответа */
  arrayPath: z.string().default(''),
  /** Шаблон текста кнопки */
  textTemplate: z.string().default(''),
  /** Шаблон callback_data */
  callbackTemplate: z.string().default(''),
  /** После нажатия оставить кнопки, скрыть нажатую или всю клавиатуру. */
  afterClick: dynamicButtonAfterClickSchema.optional(),
  /** Режим стиля */
  styleMode: z.enum(['field', 'template', 'none']).default('none'),
  /** Поле стиля */
  styleField: z.string().default(''),
  /** Шаблон стиля */
  styleTemplate: z.string().default(''),
  /** Число динамических Inline-кнопок в ряду: 1–8; старые значения до 12 нормализуются при генерации. */
  columns: z.number().min(1).max(MAX_KEYBOARD_COLUMNS).default(2),
}).passthrough());

/** Схема узла бота */
export const nodeSchema = z.object({
  /** Уникальный идентификатор узла */
  id: z.string(),
  /** Тип узла: "start", "message", "command", "command_trigger", "text_trigger", "sticker", "voice" и др. */
  /**
   * @deprecated Canonical content node is `message`.
   * `start` and `command` are kept only for backward compatibility with legacy projects.
   */
  type: z.enum(['start', 'message', 'command', 'command_trigger', 'text_trigger', 'incoming_message_trigger', 'incoming_callback_trigger', 'outgoing_message_trigger', 'group_message_trigger', 'member_trigger', 'callback_trigger', 'managed_bot_updated_trigger', 'schedule_trigger', 'api_trigger', 'sticker', 'voice', 'animation', 'location', 'contact', 'pin_message', 'unpin_message', 'delete_message', 'forward_message', 'ban_user', 'unban_user', 'mute_user', 'unmute_user', 'kick_user', 'promote_user', 'demote_user', 'admin_rights', 'photo', 'video', 'audio', 'document', 'keyboard', 'input', 'condition', 'broadcast', 'client_auth', 'media', 'create_forum_topic', 'http_request', 'get_managed_bot_token', 'answer_callback_query', 'edit_message', 'set_variable', 'psql_query', 'convert_file', 'loop', 'bot_table', 'delay', 'api_response', 'userbot_message', 'userbot_click_button', 'userbot_inline_query', 'userbot_edit_trigger', 'parallel_split', 'stop_processing', 'rate_counter', 'code', 'comment', 'send_invoice', 'create_invoice_link', 'refund_stars', 'edit_star_subscription', 'get_star_balance', 'successful_payment_trigger']),
  /** Позиция узла на холсте */
  position: z.object({
    /** Координата X */
    x: z.number(),
    /** Координата Y */
    y: z.number(),
  }),
  /** Данные узла */
  data: z.object({
    ...nodeUserbotFields.shape,
    /** Команда уже вынесена в отдельный триггер. */
    commandTriggerMigrated: z.boolean().optional(),
    /** Синонимы уже обработаны при загрузке листа. */
    synonymsMigrated: z.boolean().optional(),
    /** Условия уже перенесены в отдельные ветки. */
    conditionalMessagesMigrated: z.boolean().optional(),
    /** Сбор ответа уже перенесён в узел ввода. */
    inputMigrated: z.boolean().optional(),
    /** Встроенные кнопки уже перенесены в клавиатуру. */
    keyboardMigrated: z.boolean().optional(),
    /** Текст команды, например "/start" или "/help" */
    /** @deprecated Legacy command text for `start`/`command` nodes. New projects should use `command_trigger`. */
    command: z.string().optional(),
    /** Значение параметра deep link для триггера команды. */
    deepLinkParam: z.string().optional(),
    /** Режим сопоставления параметра deep link. */
    deepLinkMatchMode: z.enum(['exact', 'startsWith']).optional(),
    /** Сохранять ли параметр deep link в переменную. */
    deepLinkSaveToVar: z.boolean().optional(),
    /** Имя переменной для параметра deep link. */
    deepLinkVarName: z.string().optional(),
    /** Цвет заметки на холсте. */
    commentColor: z.enum(['yellow', 'blue', 'green', 'pink', 'gray']).optional(),
    /** Правила расписания фонового триггера. */
    rules: z.array(z.object({
      /** Вид расписания. */
      mode: z.enum(['interval', 'weekday', 'monthday', 'cron']),
      /** Интервал между запусками в минутах. */
      intervalMinutes: z.number().optional(),
      /** Дни недели. */
      days: z.array(z.string()).optional(),
      /** Час запуска. */
      hour: z.number().optional(),
      /** Минута запуска. */
      minute: z.number().optional(),
      /** Дни месяца. */
      monthDays: z.array(z.number()).optional(),
      /** Выражение cron. */
      cronExpression: z.string().optional(),
    }).passthrough()).optional(),
    /** Часовой пояс расписания. */
    timezone: z.string().optional(),
    /** Запускать расписание при старте бота. */
    runOnStart: z.boolean().optional(),
    /** Включено ли расписание. */
    enabled: z.boolean().optional(),
    /** Описание команды для отображения в меню BotFather */
    description: z.string().optional(),
    /** Текст сообщения, отправляемого пользователю */
    messageText: z.string().optional(),
    /** URL изображения для прикрепления к сообщению */
    imageUrl: z.string().optional(),
    /** URL видео для прикрепления к сообщению */
    videoUrl: z.string().optional(),
    /** URL аудио для прикрепления к сообщению */
    audioUrl: z.string().optional(),
    /** URL документа для прикрепления к сообщению */
    documentUrl: z.string().optional(),
    /** Имя файла документа */
    documentName: z.string().optional(),
    /** Подпись к медиафайлу */
    mediaCaption: z.string().optional(),
    /** Тип клавиатуры: "reply" — reply-клавиатура, "inline" — inline-кнопки, "none" — без клавиатуры */
    keyboardType: z.enum(['reply', 'inline', 'none']).default('none'),
    /** Идентификатор отдельной ноды клавиатуры, связанной с сообщением. */
    keyboardNodeId: z.string().optional(),
    /** Значение задержки в ноде ожидания, допускает переменные. */
    seconds: z.string().optional(),
    /** Единица измерения задержки. */
    unit: z.enum(['seconds', 'minutes', 'hours', 'days', 'weeks']).optional(),
    /** Режим выполнения задержки. */
    mode: z.enum(['blocking', 'background']).optional(),
    /** Массив кнопок клавиатуры */
    buttons: z.array(buttonSchema).default([]),
    /** Перемешивать порядок inline-кнопок при каждом показе */
    shuffleButtons: z.boolean().default(false),
    /** Включить генерацию кнопок из HTTP-ответа */
    enableDynamicButtons: z.boolean().default(false),
    /** Конфигурация динамических кнопок (генерация из HTTP-ответа) */
    dynamicButtons: dynamicButtonsSchema.optional(),
    /** Настройки макета клавиатуры */
    keyboardLayout: z.object({
      /** Строки клавиатуры с ID кнопок */
      rows: z.array(z.object({
        /** Идентификаторы кнопок в строке */
        buttonIds: z.array(z.string()),
      })).default([]),
      /** Число кнопок в ряду: Inline 1–8, Reply 1–12; старые значения нормализуются при генерации. */
      columns: z.number().min(1).max(MAX_KEYBOARD_COLUMNS).default(2),
      /** Использовать автоматическую раскладку */
      autoLayout: z.boolean().default(true),
    }).optional(),
    /** Скрывать клавиатуру после одного нажатия */
    oneTimeKeyboard: z.boolean().default(false),
    /** Подстраивать размер клавиатуры под экран */
    resizeKeyboard: z.boolean().default(true),
    /** Использовать Markdown-форматирование (устаревшее, используйте formatMode) */
    markdown: z.boolean().default(false),
    /** Режим форматирования текста: "html", "markdown", "none" */
    formatMode: z.enum(['html', 'markdown', 'none']).default('none'),
    /** Отключить превью ссылок в сообщении */
    disableLinkPreview: z.boolean().default(false),
    /**
     * @deprecated Синонимы команды — устаревшее поле.
     * Вместо синонимов используйте отдельные узлы command_trigger на холсте.
     */
    synonyms: z.array(z.string()).default([]),
    /**
     * @deprecated Режим совпадения синонимов — устаревшее поле.
     * Используется только совместно с устаревшим полем synonyms.
     */
    matchMode: z.enum(['exact', 'contains', 'fuzzy']).default('exact').optional(),
    /** Доступна только администраторам */
    adminOnly: z.boolean().default(false),
    /** Требуется авторизация пользователя */
    requiresAuth: z.boolean().default(false),
    /** Показывать команду в меню бота */
    showInMenu: z.boolean().default(true),
    /** Имя переменной для аргументов команды (после пробела); пусто = не сохранять */
    saveCommandArgsTo: z.string().optional().default(''),
    /** Таймаут выполнения команды в секундах */
    commandTimeout: z.number().optional(),
    /** Время задержки между повторными вызовами в секундах */
    cooldownTime: z.number().optional(),
    /** Максимальное количество использований в день */
    maxUsagesPerDay: z.number().optional(),
    /** Пользовательские параметры команды */
    customParameters: z.array(z.string()).default([]),
    /** ID целевого сообщения для операций с сообщениями */
    targetMessageId: z.string().optional(),
    /** ID сообщения-источника для пересылки */
    sourceMessageId: z.string().optional(),
    /** Источник ID сообщения: manual/variable/last_message/current_message/last_bot_message/reply_message/range_from_reply/last_n/custom; last — userbot_click_button */
    messageIdSource: z.enum(['manual', 'variable', 'last_message', 'current_message', 'last_bot_message', 'reply_message', 'range_from_reply', 'last_n', 'custom', 'last']).default('last_message'),
    /** ID сообщения вручную или {переменная} (для delete_message custom) */
    messageIdManual: z.string().optional(),
    /** Количество последних сообщений для удаления (режим last_n) */
    lastNCount: z.string().optional(),
    /** Источник ID чата: "current_chat" | "custom" */
    chatIdSource: z.enum(['current_chat', 'custom']).default('current_chat'),
    /** ID чата вручную или {переменная} */
    chatIdManual: z.string().optional(),
    /**
     * Не прерывать сценарий при ошибке действия. Общее поле нескольких нод с разным
     * умолчанием, поэтому его задаёт рендерер: delete_message / kick_user — true,
     * refund_stars / get_star_balance / edit_star_subscription — false.
     */
    ignoreErrors: z.boolean().optional(),
    /** Множественное удаление из переменной-массива */
    bulkDelete: z.boolean().default(false),
    /** Имя переменной с массивом message_id */
    bulkMessageIdsVariable: z.string().optional(),
    /** Источник ID сообщения для пересылки: "current_message", "last_message", "manual", "variable" */
    sourceMessageIdSource: z.enum(['current_message', 'last_message', 'manual', 'variable']).default('current_message'),
    /** ID узла, от которого пришла связь к forward_message */
    sourceMessageNodeId: z.string().optional(),
    /** Имя переменной с ID сообщения-источника */
    sourceMessageVariableName: z.string().optional(),
    /** Имя переменной для хранения данных */
    variableName: z.string().optional(),
    /** Отключить уведомление при закреплении/откреплении сообщения */
    disableNotification: z.boolean().default(false),
    /** Скрыть автора при пересылке — использует copy_message вместо forward_message */
    hideAuthor: z.boolean().default(false),
    /** ID чата назначения для пересылки сообщения */
    targetChatId: z.string().optional(),
    /** Источник ID чата назначения: "manual", "variable", "admin_ids" */
    targetChatIdSource: z.enum(['manual', 'variable', 'admin_ids']).default('manual'),
    /** Имя переменной с ID чата назначения */
    targetChatVariableName: z.string().optional(),
    /** Несколько получателей для пересылки сообщения */
    targetChatTargets: z.array(forwardMessageTargetRecipientSchema).default([]),
    /** ID топика для legacy-поля первого получателя */
    targetThreadId: z.string().optional(),
    /** Источник ID топика: "manual" или "variable" */
    targetThreadIdSource: z.enum(['manual', 'variable']).optional(),
    /** Имя переменной с ID топика */
    targetThreadIdVariable: z.string().optional(),
    /** ID целевого пользователя для операций с пользователями */
    targetUserId: z.string().optional(),
    /** Источник ID пользователя: "manual" — вручную, "variable" — из переменной, "last_message" — из последнего сообщения */
    userIdSource: z.enum(['manual', 'variable', 'last_message', 'current_user', 'reply_user', 'custom']).default('last_message'),
    /** Ручной ID или переменная для исключения пользователя. */
    userIdManual: z.string().optional(),
    /** Имя переменной с ID пользователя */
    userVariableName: z.string().optional(),
    /** ID целевой группы */
    targetGroupId: z.string().optional(),
    /** URL стикера */
    stickerUrl: z.string().optional(),
    /** File ID стикера в Telegram */
    stickerFileId: z.string().optional(),
    /** URL голосового сообщения */
    voiceUrl: z.string().optional(),
    /** URL GIF-анимации */
    animationUrl: z.string().optional(),
    /** Широта для геолокации */
    latitude: z.number().optional(),
    /** Долгота для геолокации */
    longitude: z.number().optional(),
    /** Название места */
    title: z.string().optional(),
    /** Адрес места */
    address: z.string().optional(),
    /** Foursquare ID места */
    foursquareId: z.string().optional(),
    /** Тип места в Foursquare */
    foursquareType: z.string().optional(),
    /** Картографический сервис: "yandex", "google", "2gis", "custom" */
    mapService: z.enum(['yandex', 'google', '2gis', 'custom']).default('custom'),
    /** URL карты Яндекс */
    yandexMapUrl: z.string().optional(),
    /** URL карты Google */
    googleMapUrl: z.string().optional(),
    /** URL карты 2GIS */
    gisMapUrl: z.string().optional(),
    /** Уровень масштабирования карты (1–20) */
    mapZoom: z.number().min(1).max(20).default(15),
    /** Показывать маршрут до места */
    showDirections: z.boolean().default(false),
    /** Генерировать превью карты */
    generateMapPreview: z.boolean().default(true),
    /** Номер телефона для контакта */
    phoneNumber: z.string().optional(),
    /** Имя контакта */
    firstName: z.string().optional(),
    /** Фамилия контакта */
    lastName: z.string().optional(),
    /** Telegram ID пользователя */
    userId: z.number().optional(),
    /** vCard контакта */
    vcard: z.string().optional(),
    /** Вопрос для опроса */
    question: z.string().optional(),
    /** Варианты ответов для опроса */
    options: z.array(z.string()).default([]),
    /** Разрешить несколько ответов в опросе */
    allowsMultipleAnswers: z.boolean().default(false),
    /** Анонимное голосование */
    anonymousVoting: z.boolean().default(true),
    /** Эмодзи для кубика */
    emoji: z.string().optional(),
    /** Длительность медиафайла в секундах */
    mediaDuration: z.number().optional(),
    /** Ширина медиафайла в пикселях */
    width: z.number().optional(),
    /** Высота медиафайла в пикселях */
    height: z.number().optional(),
    /** Исполнитель аудиофайла */
    performer: z.string().optional(),
    /** Размер файла в байтах */
    fileSize: z.number().optional(),
    /** Имя файла */
    filename: z.string().optional(),
    /** Тип ожидаемого ввода: "text", "number", "email", "phone", "photo", "video", "audio", "document", "location", "contact", "any" */
    inputType: z.enum(['text', 'number', 'email', 'phone', 'photo', 'video', 'audio', 'document', 'location', 'contact', 'any']).default('text'),
    /** Тип ответа пользователя: "text" — текст, "buttons" — кнопки */
    responseType: z.enum(['text', 'buttons']).default('text'),
    /** Варианты ответов с кнопками */
    responseOptions: z.array(z.object({
      /** Уникальный идентификатор варианта */
      id: z.string(),
      /** Текст кнопки */
      text: z.string(),
      /** Значение варианта */
      value: z.string().optional(),
      /** Действие при выборе: "goto", "command", "url" */
      action: z.enum(['goto', 'command', 'url']).default('goto'),
      /** Целевой узел или команда */
      target: z.string().optional(),
      /** URL для перехода */
      url: z.string().optional()
    })).default([]),
    /** Разрешить множественный выбор */
    allowMultipleSelection: z.boolean().default(false),
    /** Имя переменной для хранения множественного выбора */
    multiSelectVariable: z.string().optional(),
    /** Текст кнопки продолжения */
    continueButtonText: z.string().optional(),
    /** Целевой узел кнопки продолжения */
    continueButtonTarget: z.string().optional(),
    /** Имя переменной для сохранения ввода пользователя */
    inputVariable: z.string().optional(),
    /** Подсказка для ввода пользователя */
    inputPrompt: z.string().optional(),
    /** Регулярное выражение для валидации ввода */
    inputValidation: z.string().optional(),
    /** Ввод обязателен */
    inputRequired: z.boolean().default(true),
    /** Таймаут ожидания ввода в секундах */
    inputTimeout: z.number().optional(),
    /** Сообщение при истечении таймаута ожидания ввода */
    inputTimeoutMessage: z.string().optional(),
    /** Сообщение при неверном вводе */
    inputRetryMessage: z.string().optional(),
    /** Сообщение при успешном вводе */
    inputSuccessMessage: z.string().optional(),
    /** Включить условные сообщения */
    enableConditionalMessages: z.boolean().default(false),
    /** Массив условных сообщений */
    conditionalMessages: z.array(z.object({
      /** Уникальный идентификатор условия */
      id: z.string(),
      /** Тип условия: "user_data_exists", "user_data_equals", "user_data_not_exists", "user_data_contains", "first_time", "returning_user" */
      condition: z.enum(['user_data_exists', 'user_data_equals', 'user_data_not_exists', 'user_data_contains', 'first_time', 'returning_user']).default('user_data_exists'),
      /** Имя переменной для проверки */
      variableName: z.string().optional(),
      /** Список имён переменных для проверки */
      variableNames: z.array(z.string()).default([]),
      /** Логический оператор для нескольких условий: "AND", "OR" */
      logicOperator: z.enum(['AND', 'OR']).default('AND'),
      /** Ожидаемое значение переменной */
      expectedValue: z.string().optional(),
      /** Текст условного сообщения */
      messageText: z.string(),
      /** Режим форматирования условного сообщения: "text", "markdown", "html" */
      formatMode: z.enum(['text', 'markdown', 'html']).default('text'),
      /** Тип клавиатуры условного сообщения: "reply", "inline", "none" */
      keyboardType: z.enum(['reply', 'inline', 'none']).default('none'),
      /** Кнопки условного сообщения */
      buttons: z.array(buttonSchema).default([]),
      /** Подстраивать размер клавиатуры */
      resizeKeyboard: z.boolean().default(true).optional(),
      /** Скрывать клавиатуру после нажатия */
      oneTimeKeyboard: z.boolean().default(false).optional(),
      /** Ожидать ввод пользователя после условного сообщения */
      collectUserInput: z.boolean().default(false),
      /** Принимать текстовый ввод */
      enableTextInput: z.boolean().default(false),
      /** Принимать фото */
      enablePhotoInput: z.boolean().default(false),
      /** Принимать видео */
      enableVideoInput: z.boolean().default(false),
      /** Принимать аудио */
      enableAudioInput: z.boolean().default(false),
      /** Принимать документы */
      enableDocumentInput: z.boolean().default(false),
      /** Переменная для текстового ввода */
      inputVariable: z.string().optional(),
      /** Переменная для фото */
      photoInputVariable: z.string().optional(),
      /** Переменная для видео */
      videoInputVariable: z.string().optional(),
      /** Переменная для аудио */
      audioInputVariable: z.string().optional(),
      /** Переменная для документа */
      documentInputVariable: z.string().optional(),
      /** Ожидать текстовый ввод */
      waitForTextInput: z.boolean().default(false),
      /** Переменная для хранения текстового ввода */
      textInputVariable: z.string().optional(),
      /** Следующий узел после получения ввода */
      nextNodeAfterInput: z.string().optional(),
      /** Приоритет условия (чем выше, тем раньше проверяется) */
      priority: z.number().default(0)
    })).default([]),
    /** Запасное сообщение, если ни одно условие не выполнено */
    fallbackMessage: z.string().optional(),
    /** Сохранять ввод пользователя в базу данных */
    saveToDatabase: z.boolean().default(false),
    /** Разрешить пропустить ввод */
    allowSkip: z.boolean().default(false),
    /** Ожидать ввод пользователя */
    collectUserInput: z.boolean().default(false),
    /** ID узла, который получит ввод пользователя */
    inputTargetNodeId: z.string().optional(),
    /** Тип кнопки для ввода: "inline", "reply" */
    inputButtonType: z.enum(['inline', 'reply']).default('inline'),
    /** Включить автоматический переход на следующий узел */
    enableAutoTransition: z.boolean().default(false),
    /** ID узла для автоматического перехода */
    autoTransitionTo: z.string().optional(),
    /** @deprecated Stable link to the originating node for legacy/compatibility flows. Use `autoTransitionTo` for execution flow, `sourceNodeId` for identity. */
    sourceNodeId: z.string().optional(),
    /** Минимальная длина текстового ввода */
    minLength: z.number().optional(),
    /** Максимальная длина текстового ввода */
    maxLength: z.number().optional(),
    /** Placeholder для поля ввода */
    placeholder: z.string().optional(),
    /** Значение по умолчанию */
    defaultValue: z.string().optional(),
    /** Добавлять значение к существующей переменной, а не перезаписывать */
    appendVariable: z.boolean().default(false),
    /** Сохранять метаданные медиа в отдельные переменные (суффиксы _thumbnail, _duration и т.д.) */
    saveMediaMetadata: z.boolean().optional().default(false),
    /** Список включённых суффиксов метаданных (если пуст — сохраняются все) */
    mediaMetadataSuffixes: z.array(z.string()).optional().default([]),
    /** Кастомные имена переменных метаданных: ключ — суффикс, значение — имя */
    mediaMetadataCustomNames: z.record(z.string(), z.string()).optional().default({}),
    /** Фильтры переменных (ключ — имя переменной, значение — фильтр) */
    variableFilters: z.record(z.string(), z.string()).default({}),
    /** Включить обработку действий пользователей */
    enableUserActions: z.boolean().default(false),
    /** Триггер действия: "join", "leave", "message", "button_click", "custom" */
    actionTrigger: z.enum(['join', 'leave', 'message', 'button_click', 'custom']).optional(),
    /** Текст для триггера типа "custom" */
    triggerText: z.string().optional(),
    /** Тип действия пользователя: "message", "command", "button", "media" */
    userActionType: z.enum(['message', 'command', 'button', 'media']).optional(),
    /** Тег действия для группировки */
    actionTag: z.string().optional(),
    /** Сообщение при выполнении действия */
    actionMessage: z.string().optional(),
    /** Выполнять действие без уведомления */
    silentAction: z.boolean().default(false),
    /** MIME-тип файла */
    mimeType: z.string().optional(),
    /** Название набора стикеров */
    stickerSetName: z.string().optional(),
    /** Имя файла */
    fileName: z.string().optional(),
    /** Город */
    city: z.string().optional(),
    /** Страна */
    country: z.string().optional(),
    /** Принимать текстовый ввод (верхний уровень) */
    enableTextInput: z.boolean().optional(),
    /** Принимать фото (верхний уровень) */
    enablePhotoInput: z.boolean().optional(),
    /** Принимать видео (верхний уровень) */
    enableVideoInput: z.boolean().optional(),
    /** Принимать аудио (верхний уровень) */
    enableAudioInput: z.boolean().optional(),
    /** Принимать документы (верхний уровень) */
    enableDocumentInput: z.boolean().optional(),
    /** Переменная для фото (верхний уровень) */
    photoInputVariable: z.string().optional(),
    /** Переменная для видео (верхний уровень) */
    videoInputVariable: z.string().optional(),
    /** Переменная для аудио (верхний уровень) */
    audioInputVariable: z.string().optional(),
    /** Переменная для документа (верхний уровень) */
    documentInputVariable: z.string().optional(),
    /** Имя узла или элемента */
    name: z.string().optional(),
    /** Метка для отображения */
    label: z.string().optional(),
    /** Символ галочки для выбранных элементов (selection без группы) */
    checkmarkSymbol: z.string().optional(),
    /** Символ галочки для множественного выбора */
    multiSelectCheckmark: z.string().optional(),
    /** Символ выбранной кнопки в радиогруппе (selectionGroup) */
    radioSelectedSymbol: z.string().optional(),
    /** Символ невыбранной кнопки в радиогруппе (selectionGroup) */
    radioUnselectedSymbol: z.string().optional(),
    /** Длительность ограничения в секундах (для mute_user) */
    duration: z.number().optional(),
    /** Длительность мута в секундах */
    muteDuration: z.number().optional(),
    /** Причина действия (бан, мут, кик) */
    reason: z.string().optional(),
    /** Право изменять информацию группы */
    canChangeInfo: z.boolean().default(false),
    /** Право удалять сообщения */
    canDeleteMessages: z.boolean().default(false),
    /** Право банить пользователей */
    canBanUsers: z.boolean().default(false),
    /** Право приглашать пользователей */
    canInviteUsers: z.boolean().default(false),
    /** Право закреплять сообщения */
    canPinMessages: z.boolean().default(false),
    /** Право добавлять администраторов */
    canAddAdmins: z.boolean().default(false),
    /** Право ограничивать участников */
    canRestrictMembers: z.boolean().default(false),
    /** Право повышать участников */
    canPromoteMembers: z.boolean().default(false),
    /** Право управлять видеочатами */
    canManageVideoChats: z.boolean().default(false),
    /** Право управлять темами */
    canManageTopics: z.boolean().default(false),
    /** Администратор анонимен */
    isAnonymous: z.boolean().default(false),
    /** Право управлять чатом (promote_user), только если задано */
    canManageChat: z.boolean().optional(),
    /** Право публиковать сообщения (promote_user), только если задано */
    canPostMessages: z.boolean().optional(),
    /** Право редактировать сообщения (promote_user), только если задано */
    canEditMessages: z.boolean().optional(),
    /** Право управлять личными сообщениями (promote_user), только если задано */
    canManageDirectMessages: z.boolean().optional(),
    /** Право управлять тегами (promote_user), только если задано */
    canManageTags: z.boolean().optional(),
    /** Право отправлять приветствия (promote_user), только если задано */
    canSendWelcomeMessages: z.boolean().optional(),
    /** Разрешить отправку сообщений (для mute_user) */
    canSendMessages: z.boolean().default(true),
    /** Разрешить отправку аудио (для mute_user) */
    canSendAudios: z.boolean().optional(),
    /** Разрешить отправку документов (для mute_user) */
    canSendDocuments: z.boolean().optional(),
    /** Разрешить отправку фото (для mute_user) */
    canSendPhotos: z.boolean().optional(),
    /** Разрешить отправку видео (для mute_user) */
    canSendVideos: z.boolean().optional(),
    /** Разрешить отправку видеозаметок (для mute_user) */
    canSendVideoNotes: z.boolean().optional(),
    /** Разрешить отправку голосовых (для mute_user) */
    canSendVoiceNotes: z.boolean().optional(),
    /** Разрешить реакции (для mute_user) */
    canReactToMessages: z.boolean().optional(),
    /** Разрешить отправку опросов (для mute_user) */
    canSendPolls: z.boolean().default(true),
    /** Разрешить отправку других сообщений (для mute_user) */
    canSendOtherMessages: z.boolean().default(true),
    /** Разрешить добавление превью ссылок (для mute_user) */
    canAddWebPagePreviews: z.boolean().default(true),
    /** Разрешить изменение информации группы (для mute_user) */
    canChangeGroupInfo: z.boolean().default(true),
    /** Разрешить приглашать пользователей (для mute_user, дубль) */
    canInviteUsers2: z.boolean().default(true),
    /** Разрешить закреплять сообщения (для mute_user, дубль) */
    canPinMessages2: z.boolean().default(true),
    /** Дата окончания бана (Unix timestamp, 0 — навсегда) */
    untilDate: z.number().optional(),
    /** ID пользователя для управления правами администратора */
    adminTargetUserId: z.string().optional(),
    /** Источник ID администратора: "manual", "variable", "last_message" */
    adminUserIdSource: z.enum(['manual', 'variable', 'last_message']).default('last_message'),
    /** Имя переменной с ID администратора */
    adminUserVariableName: z.string().optional(),
    /** Право управлять чатом (admin_rights) */
    can_manage_chat: z.boolean().default(false),
    /** Право публиковать сообщения (admin_rights) */
    can_post_messages: z.boolean().default(false),
    /** Право редактировать сообщения (admin_rights) */
    can_edit_messages: z.boolean().default(false),
    /** Право удалять сообщения (admin_rights) */
    can_delete_messages: z.boolean().default(false),
    /** Право публиковать истории (admin_rights) */
    can_post_stories: z.boolean().default(false),
    /** Право редактировать истории (admin_rights) */
    can_edit_stories: z.boolean().default(false),
    /** Право удалять истории (admin_rights) */
    can_delete_stories: z.boolean().default(false),
    /** Право управлять видеочатами (admin_rights) */
    can_manage_video_chats: z.boolean().default(false),
    /** Право ограничивать участников (admin_rights) */
    can_restrict_members: z.boolean().default(false),
    /** Право повышать участников (admin_rights) */
    can_promote_members: z.boolean().default(false),
    /** Право изменять информацию (admin_rights) */
    can_change_info: z.boolean().default(false),
    /** Право приглашать пользователей (admin_rights) */
    can_invite_users: z.boolean().default(false),
    /** Право закреплять сообщения (admin_rights) */
    can_pin_messages: z.boolean().default(false),
    /** Право управлять темами (admin_rights) */
    can_manage_topics: z.boolean().default(false),
    /** Администратор анонимен (admin_rights) */
    is_anonymous: z.boolean().default(false),
    /** Право управлять личными сообщениями (admin_rights) */
    can_manage_direct_messages: z.boolean().optional(),
    /** Право управлять тегами (admin_rights) */
    can_manage_tags: z.boolean().optional(),
    /** Право отправлять приветственные сообщения (admin_rights) */
    can_send_welcome_messages: z.boolean().optional(),
    /** ID чата для управления правами */
    adminChatId: z.string().optional(),
    /** Источник ID чата: "manual", "variable", "current_chat" */
    adminChatIdSource: z.enum(['manual', 'variable', 'current_chat']).default('current_chat'),
    /** Имя переменной с ID чата */
    adminChatVariableName: z.string().optional(),
    /**
     * Массив прикреплённых медиафайлов.
     * Каждый элемент — строка одного из форматов:
     * - URL или путь: `"/uploads/123/file.mp4"`, `"https://..."`
     * - Переменная: `"{var.photo}"`
     * - Telegram file_id по токенам (JSON): `'{"__type":"file_id","mediaType":"photo","fileIdsByToken":{"42":"AgACAgI..."}}'`
     */
    attachedMedia: z.array(z.string()).default([]),
    /**
     * URL видео внутри блока «Медиафайл», которые нужно отправить как GIF.
     * Галочка на конкретный файл. .gif в список не входит: он и так анимация.
     */
    sendAsGifUrls: z.array(z.string()).optional(),
    /** Произвольный текст (используется в некоторых узлах) */
    text: z.string().optional(),
    /** Действие узла (используется в некоторых узлах) */
    action: z.string().optional(),
    /** Ожидать текстовый ввод (устаревшее, используйте enableTextInput) */
    waitForTextInput: z.boolean().optional(),
    /** Тип API для рассылки: "bot" — через бота, "client" — через клиент */
    broadcastApiType: z.enum(['bot', 'client']).default('bot').optional(),
    /** ID узла с контентом рассылки */
    broadcastTargetNode: z.string().optional(),
    /** Включить рассылку */
    enableBroadcast: z.boolean().default(false).optional(),
    /** Запрашивать подтверждение перед рассылкой */
    enableConfirmation: z.boolean().default(false).optional(),
    /** Текст запроса подтверждения */
    confirmationText: z.string().optional(),
    /** Сообщение об успешной рассылке */
    successMessage: z.string().optional(),
    /** Сообщение об ошибке рассылки */
    errorMessage: z.string().optional(),
    /** Имя сессии для client_auth */
    sessionName: z.string().default('user_session').optional(),
    /** Сессия создана */
    sessionCreated: z.boolean().default(false).optional(),
    /** Список текстов для текстового триггера */
    textSynonyms: z.array(z.string()).default([]),
    /** Режим совпадения текстового триггера: "exact" — точное, "contains" — содержит */
    textMatchType: z.enum(['exact', 'contains']).default('exact'),
    /** Значение или префикс callback-запроса, обрабатываемого узлом callback_trigger. */
    callbackData: z.string().optional(),
    /** Без явно выбранного режима генератор сравнивает всю строку. */
    matchType: z.enum(['exact', 'startswith']).optional(),
    /** Шаблон извлечения полей из полученного значения кнопки. */
    callbackParseTemplate: z.string().optional(),
    /** Соответствие полей шаблона переменным пользователя. */
    callbackSaveVariables: z.array(z.object({
      /** Имя поля внутри фигурных скобок шаблона. */
      templateVar: z.string(),
      /** Имя переменной для записи извлечённого значения. */
      saveAs: z.string(),
    })).optional(),
    /** Переменная для проверки в узле условия, например "{{user_name}}" */
    variable: z.string().optional(),
    /** ID форум-группы для создания топика */
    forumChatId: z.string().optional(),
    /** Источник ID чата: "manual" — вручную, "variable" — из переменной */
    forumChatIdSource: z.enum(['manual', 'variable']).default('manual'),
    /** Имя переменной с ID форум-группы */
    forumChatVariableName: z.string().optional(),
    /** Название создаваемого топика, поддерживает {переменные} */
    topicName: z.string().optional(),
    /** Цвет иконки топика (числовое значение цвета Telegram) */
    topicIconColor: z.string().optional(),
    /** Имя переменной для сохранения thread_id созданного топика */
    saveThreadIdTo: z.string().optional(),
    /** Имя переменной для сохранения ID отправленного сообщения */
    saveMessageIdTo: z.string().optional(),
    /** Переменная для сохранения bot.id управляемого бота */
    saveBotIdTo: z.string().optional(),
    /** Переменная для сохранения bot.username управляемого бота */
    saveBotUsernameTo: z.string().optional(),
    /** Переменная для сохранения bot.first_name управляемого бота */
    saveBotNameTo: z.string().optional(),
    /** Переменная для сохранения user.id создателя бота */
    saveCreatorIdTo: z.string().optional(),
    /** Переменная для сохранения user.username создателя бота */
    saveCreatorUsernameTo: z.string().optional(),
    /** Фильтр по user.id — реагировать только на конкретного пользователя */
    filterByUserId: z.string().optional(),
    /** Не создавать топик повторно, если переменная saveThreadIdTo уже заполнена */
    skipIfExists: z.boolean().default(false),
    /** Фильтр типа чата для incoming_message_trigger */
    imtChatTypeFilter: z.enum(['any', 'private', 'group']).default('any'),
    /** ID группы для incoming_message_trigger (без -100) */
    imtGroupChatId: z.string().optional(),
    /** Источник ID группы для incoming_message_trigger */
    imtGroupChatIdSource: z.enum(['manual', 'variable']).optional(),
    /** Проверять _stop_processing перед вызовом handler в middleware */
    imtStopOnFlag: z.boolean().default(true),
    /** ID группы для триггера сообщения в группе */
    groupChatId: z.string().optional(),
    /** Источник ID группы: "manual" — вручную, "variable" — из переменной */
    groupChatIdSource: z.enum(['manual', 'variable']).optional(),
    /** Имя переменной с ID группы */
    groupChatVariableName: z.string().optional(),
    /** Имя переменной где у пользователей хранится thread_id */
    threadIdVariable: z.string().optional(),
    /** Имя переменной куда положить найденный user_id */
    resolvedUserIdVariable: z.string().optional(),
    /** Тип события участника: join, leave или both */
    memberEventType: z.enum(['join', 'leave', 'both']).optional().default('join'),
    /** Переменная для сохранения user.id вошедшего участника */
    saveJoinedUserIdTo: z.string().optional(),
    /** Переменная для сохранения username вошедшего участника */
    saveJoinedUsernameTo: z.string().optional(),
    /** Переменная для сохранения user.id вышедшего участника */
    saveLeftUserIdTo: z.string().optional(),
    /** Переменная для сохранения username вышедшего участника */
    saveLeftUsernameTo: z.string().optional(),
    /** Ветки узла условия */
    branches: z.array(conditionBranchSchema).default([]),
    /** Ветки узла параллельного запуска (parallel_split) */
    parallelBranches: z.array(z.object({
      /** Уникальный идентификатор ветки (порта) */
      id: z.string(),
      /** Подпись порта на холсте */
      label: z.string().default(''),
      /** ID стартовой ноды ветки */
      target: z.string().optional(),
      /** ID ноды, запускаемой при ошибке ветки (фоллбек для паттерна сбора) */
      onErrorTarget: z.string().optional(),
    })).optional().default([]),
    /** Лимит одновременных веток parallel_split (0 = без лимита) */
    maxConcurrent: z.number().optional().default(5),
    /** Ждать завершения всех веток parallel_split перед выходом из обработчика */
    awaitAll: z.boolean().optional().default(false),
    /** Не запускать parallel_split повторно, пока предыдущий прогон пользователя не завершён */
    skipIfRunning: z.boolean().optional().default(true),
    /** Ключ in-memory счётчика rate_counter */
    counterKey: z.string().optional(),
    /** Размер окна rate_counter в секундах */
    windowSeconds: z.string().optional(),
    /** Список получателей сообщения (для узлов message и media) */
    messageSendRecipients: z.array(z.object({
      /** Уникальный ID получателя */
      id: z.string(),
      /** Тип получателя: пользователь, по ID чата, администраторам */
      type: z.enum(['user', 'chat_id', 'admin_ids']).default('user'),
      /** ID чата или канала */
      chatId: z.string().optional(),
      /** ID топика в группе */
      threadId: z.string().optional(),
      /** Добавить префикс -100 для групп/каналов */
      isGroup: z.boolean().optional().default(false),
      /** Токен бота для отправки (опционально, по умолчанию — токен текущего бота) */
      botToken: z.string().optional(),
    })).optional().default([]),
    /** Целевой чат для отправки (legacy) */
    messageSendTarget: z.string().optional(),
    /** ID чата для отправки (legacy) */
    messageSendChatId: z.string().optional(),
    /** ID топика для отправки (legacy) */
    messageSendThreadId: z.string().optional(),
    /** URL для HTTP запроса, поддерживает переменные {var} */
    httpRequestUrl: z.string().optional(),
    /** Выход после любого ответа либо раздельные выходы для успеха и ошибки. */
    httpRequestRoutingMode: z.enum(['after_request', 'success_error']).optional(),
    /** Целевая нода для ошибки HTTP-запроса при раздельной маршрутизации. */
    httpRequestErrorTarget: z.string().optional(),
    /** Путь редактора сохраняет двойной слеш внутри URL; адрес сервера берётся из httpRequestUrl. */
    httpRequestPathTemplate: z.string().regex(/^(?!\s*[a-z][a-z\d+.-]*:)[^?#\\\u0000-\u001f\u007f]*$/i).optional(),
    /** Имя пользовательской переменной для токена из пути. Пустая строка отключает сохранение. */
    httpRequestPathTokenVariable: z.string().refine(value => value === '' || isHttpTokenVariableName(value),
      { message: 'Укажите имя пользовательской переменной без фигурных скобок.' }).optional(),
    /** Введённые в редакторе значения параметров пути; пустой массив сбрасывает все строки. */
    httpRequestPathValues: z.array(z.object({
      /** Имя параметра между фигурными скобками шаблона. */
      name: z.string().min(1),
      /** Текст пользователя до подстановки и кодирования в исполняемом адресе. */
      value: z.string(),
    })).optional(),
    /** HTTP-метод для выполнения запроса. */
    httpRequestMethod: z.enum(HTTP_REQUEST_METHODS).default('GET').optional(),
    /** Имя приоритетного параметра на холсте из ранних проектов. */
    httpRequestPreviewParameter: z.string().optional(),
    /** Видимые в редакторе строки, которые не включаются в отправляемые параметры и заголовки. */
    httpRequestOmittedParameters: z.array(z.object({
      /** Расположение параметра в настройках запроса. */
      in: z.enum(['query', 'header']),
      /** Точное имя параметра. */
      name: z.string().min(1),
      /** Место строки среди сохранённых пар этой секции. */
      index: z.number().int().nonnegative().optional(),
    })).optional(),
    /** Переносимый снимок выбранной операции для подписи на холсте. */
    httpCollectionOperation: z.object({
      /** Идентификатор исходной сохранённой коллекции в проекте. */
      collectionId: z.string().uuid().optional(),
      /** Отображаемое название коллекции на момент добавления узла. */
      collectionTitle: z.string().trim().min(1),
      /** Метод, объявленный в исходной спецификации. */
      method: z.enum(HTTP_REQUEST_METHODS),
      /** Шаблон пути операции без строки запроса и фрагмента. */
      path: z.string().startsWith('/').regex(/^[^?#]+$/),
      /** Исходное имя операции при наличии. */
      operationId: z.string().optional(),
      /** Заголовок операции из спецификации при наличии. */
      summary: z.string().optional(),
      /** Дополнительные параметры, доступные в настройках по выбору пользователя. */
      optionalParameters: z.array(z.object({
        /** Имя параметра в спецификации. */
        name: z.string().min(1),
        /** Расположение параметра в HTTP-запросе. */
        in: z.enum(['query', 'header']),
      })).optional(),
      /** Подписи и признаки чувствительности query-параметров из исходной операции. */
      queryParameterHints: z.array(z.object({
        /** Точное имя параметра в строке запроса. */
        name: z.string().min(1),
        /** Короткая подпись, полученная из схемы параметра. */
        title: z.string().optional(),
        /** Признак чувствительного поля, перенесённый из описания операции. */
        sensitive: z.boolean().optional(),
      })).optional(),
      /** Данные числовых и логических параметров из ранних снимков карточки. */
      cardParameters: z.array(z.object({
        /** Исходное имя параметра запроса. */
        name: z.string().min(1),
        /** Заголовок из спецификации, если автор его указал. */
        title: z.string().optional(),
        /** Тип значения на момент создания снимка. */
        type: z.enum(['integer', 'number', 'boolean']),
      })).optional(),
    }).optional(),
    /** Заголовки запроса в формате JSON строки */
    httpRequestHeaders: z.string().optional(),
    /** Тело запроса в формате JSON строки */
    httpRequestBody: z.string().optional(),
    /** Таймаут запроса в секундах */
    httpRequestTimeout: z.number().default(30).optional(),
    /** Имя переменной для сохранения ответа */
    httpRequestResponseVariable: z.string().optional(),
    /** Путь к извлекаемому значению в JSON-ответе. */
    httpRequestResponseJsonPath: z.string().optional(),
    /** Переменная для извлечённого значения ответа. */
    httpRequestResponseExtractTo: z.string().optional(),
    /** Имя переменной для сохранения HTTP статус кода */
    httpRequestStatusVariable: z.string().optional(),
    /** Источник bot_id для get_managed_bot_token */
    botIdSource: z.string().optional(),
    /** Имя переменной с bot_id для get_managed_bot_token */
    botIdVariable: z.string().optional(),
    /** Ручной bot_id для get_managed_bot_token */
    botIdManual: z.string().optional(),
    /** Переменная для сохранения токена get_managed_bot_token */
    saveTokenTo: z.string().optional(),
    /** Переменная для сохранения ошибки get_managed_bot_token */
    saveErrorTo: z.string().optional(),
    /** Query параметры в формате JSON строки [{key, value}] */
    httpRequestQueryParams: z.string().optional(),
    /** Формат тела запроса: json, form-urlencoded, raw */
    httpRequestBodyFormat: z.enum(['json', 'form-urlencoded', 'raw']).default('json').optional(),
    /** Тип аутентификации */
    httpRequestAuthType: z.enum(['none', 'basic', 'bearer', 'header', 'query']).default('none').optional(),
    /** Bearer токен */
    httpRequestAuthBearerToken: z.string().optional(),
    /** Basic auth логин */
    httpRequestAuthBasicUsername: z.string().optional(),
    /** Basic auth пароль */
    httpRequestAuthBasicPassword: z.string().optional(),
    /** Имя заголовка для header auth */
    httpRequestAuthHeaderName: z.string().optional(),
    /** Значение заголовка для header auth */
    httpRequestAuthHeaderValue: z.string().optional(),
    /** Имя query параметра для query auth */
    httpRequestAuthQueryName: z.string().optional(),
    /** Значение query параметра для query auth */
    httpRequestAuthQueryValue: z.string().optional(),
    /** Формат ответа: autodetect, json, text, file (base64) */
    httpRequestResponseFormat: z.enum(['autodetect', 'json', 'text', 'file']).default('autodetect').optional(),
    /** Не падать при HTTP ошибках (4xx, 5xx) */
    httpRequestIgnoreHttpErrors: z.boolean().default(false).optional(),
    /** Игнорировать ошибки SSL сертификата */
    httpRequestIgnoreSsl: z.boolean().default(false).optional(),
    /** Следовать редиректам */
    httpRequestFollowRedirects: z.boolean().default(true).optional(),
    /** Включить пагинацию для HTTP запроса */
    httpRequestEnablePagination: z.boolean().default(false).optional(),
    /** Режим пагинации: interactive — кнопки, fetch_all — собрать все страницы */
    httpRequestPaginationMode: z.enum(['interactive', 'fetch_all']).default('interactive').optional(),
    /** Имя переменной offset для интерактивной пагинации */
    httpRequestPaginationOffsetVar: z.string().optional(),
    /** Поле с общим количеством записей в ответе API */
    httpRequestPaginationTotalField: z.string().default('count').optional(),
    /** Поле с массивом элементов в ответе API */
    httpRequestPaginationItemsField: z.string().default('items').optional(),
    /** Количество элементов на страницу */
    httpRequestPaginationLimit: z.number().default(10).optional(),
    /** Максимальное количество страниц для режима fetch_all */
    httpRequestPaginationMaxPages: z.number().default(20).optional(),
    /** Включить batch-режим: параллельные запросы по массиву */
    httpRequestBatchEnabled: z.boolean().default(false).optional(),
    /** Переменная-источник с массивом для batch-режима */
    httpRequestBatchSource: z.string().optional(),
    /** Имя элемента массива (для подстановки в URL/path) */
    httpRequestBatchItemVar: z.string().default('item').optional(),
    /** Переменная для сохранения массива результатов */
    httpRequestBatchResultVariable: z.string().optional(),
    /** Поля результата batch-режима: [{key: "name", value: "{item.name}"}] */
    httpRequestBatchResultFields: z.array(z.object({
      /** Имя поля в объекте результата */
      key: z.string(),
      /** Шаблон значения ({item.field} или __extracted__ для извлечённого) */
      value: z.string(),
    })).optional().default([]),
    /** Словарь обложек медиафайлов: ключ — URL видео, значение — URL обложки */
    attachedMediaThumbnails: z.record(z.string(), z.string()).optional().default({}),
    /** SQL-запрос для узла psql_query, поддерживает {переменные} */
    query: z.string().default(''),
    /** Источник подключения для SQL-запроса. */
    connectionSource: z.enum(['builtin', 'env', 'custom']).optional(),
    /** Имя переменной окружения с адресом базы. */
    connectionEnvVar: z.string().optional(),
    /** Адрес подключения, заданный пользователем. */
    connectionString: z.string().optional(),
    /** Переменная для сохранения результата запроса */
    saveResultTo: z.string().default(''),
    /** Параметры операций с таблицей проекта */
    ...botTableFields,
    /**
     * Формат результата:
     * psql_query: json | text | first_row | affected;
     * bot_table: first_row | all_rows | scalar | count | random_row
     */
    resultFormat: z.enum([
      'json',
      'text',
      'first_row',
      'affected',
      'all_rows',
      'scalar',
      'count',
      'random_row',
    ]).default('first_row'),
    /** Шаблон строки для формата text, например "{name} — {value}" */
    textTemplate: z.string().default(''),
    /** Присваивания переменных для узла set_variable */
    assignments: z.array(assignmentSchema).default([]),
    /** Режим конвертации файла: toFile — данные в файл */
    convertFileMode: z.enum(['toFile']).default('toFile'),
    /** Входная переменная с json-массивом для convert_file */
    convertFileInputVariable: z.string().default(''),
    /** Формат выходного файла: csv или json */
    convertFileFormat: z.enum(['csv', 'json']).default('csv'),
    /** Имя выходного файла, поддерживает {date} */
    convertFileFileName: z.string().default('export_{date}.csv'),
    /** Разделитель для CSV формата */
    convertFileCsvDelimiter: z.string().default(','),
    /** Включать заголовки в CSV */
    convertFileIncludeHeaderRow: z.boolean().default(true),
    /** Переменная для сохранения file-объекта */
    convertFileOutputVariable: z.string().default(''),
    /** Python-код узла code */
    code: z.string().optional().default(''),
    /** HTTP-метод входящего API (api_trigger) */
    apiMethod: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).default('POST').optional(),
    /** Путь эндпоинта, например /payment */
    apiPath: z.string().default('').optional(),
    /** Secret-токен для заголовка X-Api-Secret / Authorization */
    apiSecretToken: z.string().default('').optional(),
    /** Переменная для сохранения тела запроса */
    apiSaveBodyTo: z.string().default('').optional(),
    /** Переменная для сохранения query-параметров */
    apiSaveQueryTo: z.string().default('').optional(),
    /** Переменная для сохранения заголовков */
    apiSaveHeadersTo: z.string().default('').optional(),
    /** Автопарсинг JSON body */
    apiParseJson: z.boolean().default(true).optional(),
    /** HTTP-статус ответа (api_response) */
    apiResponseStatusCode: z.number().default(200).optional(),
    /** Тело HTTP-ответа с {переменными} */
    apiResponseBody: z.string().default('{"ok":true}').optional(),
    /** Content-Type ответа */
    apiResponseContentType: z.enum(['application/json', 'text/plain', 'text/html']).default('application/json').optional(),
    /** Дополнительные заголовки ответа */
    apiResponseHeaders: z.array(z.object({
      /** Имя заголовка */
      key: z.string(),
      /** Значение заголовка */
      value: z.string(),
    })).default([]).optional(),
    /** Название товара в счёте (1–32 знака) */
    invoiceTitle: z.string().optional().default(''),
    /** Описание товара в счёте (1–255 знаков) */
    invoiceDescription: z.string().optional().default(''),
    /** Цена (звёзды или минимальные единицы валюты; целое или {переменная}); fallback если invoicePrices пуст */
    invoiceAmount: z.string().optional().default('1'),
    /** Несколько строк LabeledPrice; пусто → одна строка из invoiceAmount */
    invoicePrices: z.array(z.object({
      /** ID строки в UI */
      id: z.string(),
      /** Подпись позиции (LabeledPrice.label) */
      label: z.string(),
      /** Сумма в минорных единицах или {переменная} */
      amount: z.string(),
    })).optional().default([]),
    /** Валюта счёта: XTR или ISO 4217 из Bot Payments */
    invoiceCurrency: z.string().optional().default('XTR'),
    /** Источник provider_token при фиате: inline | env */
    invoiceProviderSource: z.string().optional().default('inline'),
    /** Токен провайдера, если invoiceProviderSource=inline */
    invoiceProviderToken: z.string().optional().default(''),
    /** Имя env-ключа токена, если invoiceProviderSource=env */
    invoiceProviderTokenEnv: z.string().optional().default('PAYMENT_PROVIDER_TOKEN'),
    /** Запросить имя покупателя (фиат, need_name) */
    invoiceNeedName: z.boolean().optional().default(false),
    /** Запросить email (фиат, need_email) */
    invoiceNeedEmail: z.boolean().optional().default(false),
    /** Запросить телефон (фиат, need_phone_number) */
    invoiceNeedPhone: z.boolean().optional().default(false),
    /** Запросить адрес доставки (фиат, need_shipping_address) */
    invoiceNeedShipping: z.boolean().optional().default(false),
    /** Цена зависит от доставки (фиат, is_flexible) */
    invoiceIsFlexible: z.boolean().optional().default(false),
    /** Передать телефон провайдеру (фиат) */
    invoiceSendPhoneToProvider: z.boolean().optional().default(false),
    /** Передать email провайдеру (фиат) */
    invoiceSendEmailToProvider: z.boolean().optional().default(false),
    /** Защита контента счёта (sendInvoice.protect_content) */
    invoiceProtectContent: z.boolean().optional().default(false),
    /** Макс. чаевые в минорных единицах (фиат); пусто = не слать */
    invoiceMaxTipAmount: z.string().optional().default(''),
    /** Предложенные чаевые через запятую, напр. "10,20,50" */
    invoiceSuggestedTipAmounts: z.string().optional().default(''),
    /** JSON для провайдера (provider_data), допускает {переменные} */
    invoiceProviderData: z.string().optional().default(''),
    /** Deep-link start_parameter при пересылке счёта */
    invoiceStartParameter: z.string().optional().default(''),
    /** Подписка на 30 дней (только create_invoice_link + XTR; у send_invoice Telegram запрещает) */
    invoiceSubscription: z.boolean().optional().default(false),
    /** URL картинки товара (необязательно) */
    invoicePhotoUrl: z.string().optional().default(''),
    /** Размер фото в байтах (photo_size) */
    invoicePhotoSize: z.string().optional().default(''),
    /** Ширина фото (photo_width) */
    invoicePhotoWidth: z.string().optional().default(''),
    /** Высота фото (photo_height) */
    invoicePhotoHeight: z.string().optional().default(''),
    /** ID темы форума (message_thread_id), пусто = обычный чат */
    invoiceMessageThreadId: z.string().optional().default(''),
    /** ID топика direct messages */
    invoiceDirectMessagesTopicId: z.string().optional().default(''),
    /** Тихая отправка счёта */
    invoiceDisableNotification: z.boolean().optional().default(false),
    /** message_id сообщения для reply_to */
    invoiceReplyToMessageId: z.string().optional().default(''),
    /** ID эффекта сообщения (личка) */
    invoiceMessageEffectId: z.string().optional().default(''),
    /** Платный broadcast (allow_paid_broadcast) */
    invoiceAllowPaidBroadcast: z.boolean().optional().default(false),
    /** JSON suggested_post_parameters */
    invoiceSuggestedPostParams: z.string().optional().default(''),
    /** Скрытая метка покупки; пусто = id узла */
    invoicePayload: z.string().optional().default(''),
    /** Переменная для сохранения суммы оплаты */
    savePaymentAmountTo: z.string().optional().default(''),
    /** Переменная для сохранения кода покупки */
    savePaymentChargeIdTo: z.string().optional().default(''),
    /** Переменная для order_info.name после оплаты */
    saveOrderNameTo: z.string().optional().default(''),
    /** Переменная для order_info.email после оплаты */
    saveOrderEmailTo: z.string().optional().default(''),
    /** Переменная для order_info.phone_number после оплаты */
    saveOrderPhoneTo: z.string().optional().default(''),
    /** Переменная для URL ссылки на счёт (create_invoice_link) */
    saveInvoiceLinkTo: z.string().optional().default(''),
    /** ID узла после оплаты по ссылке (create_invoice_link) */
    afterPaymentTo: z.string().optional().default(''),
    /** Проверка pre_checkout: always (по умолчанию, всегда ok=True) или condition */
    preCheckoutMode: z.string().optional().default('always'),
    /** Переменная пользователя для режима condition */
    preCheckoutVariable: z.string().optional().default(''),
    /** Оператор как у condition: equals, filled, greater_than и остальные переменные */
    preCheckoutOperator: z.string().optional().default('filled'),
    /** Значение сравнения, допускает {переменные} */
    preCheckoutValue: z.string().optional().default(''),
    /** Второе значение для оператора between */
    preCheckoutValue2: z.string().optional().default(''),
    /** Текст отказа до списания (answerPreCheckoutQuery error_message); пусто — запасной русский */
    preCheckoutErrorMessage: z.string().optional().default(''),
    /** Источник user_id для возврата: current_user | custom */
    refundUserSource: z.string().optional().default('current_user'),
    /** ID пользователя или {переменная} при refundUserSource=custom */
    refundUserId: z.string().optional().default(''),
    /** Код покупки (telegram_payment_charge_id), допускает {переменные} */
    refundChargeId: z.string().optional().default(''),
    /** Сообщение, если код покупки пустой */
    refundMsgEmpty: z.string().optional().default('Пожалуйста, укажите код покупки: /back КОД'),
    /** Сообщение, если код не найден (CHARGE_NOT_FOUND и прочие) */
    refundMsgNotFound: z.string().optional().default('Такой код покупки не найден. Проверьте данные и попробуйте снова.'),
    /** Сообщение, если возврат уже был (CHARGE_ALREADY_REFUNDED) */
    refundMsgAlreadyRefunded: z.string().optional().default('За эту покупку уже ранее был произведён возврат.'),
    /** Выход «Пустой код» */
    refundEmptyTarget: z.string().optional().default(''),
    /** Выход «Код не найден» */
    refundNotFoundTarget: z.string().optional().default(''),
    /** Выход «Уже возвращён» */
    refundAlreadyRefundedTarget: z.string().optional().default(''),
    /** Источник user_id для управления подпиской: current_user | custom */
    subscriptionUserSource: z.string().optional().default('current_user'),
    /** ID пользователя или {переменная} при subscriptionUserSource=custom */
    subscriptionUserId: z.string().optional().default(''),
    /** Код покупки подписки (telegram_payment_charge_id) */
    subscriptionChargeId: z.string().optional().default(''),
    /** Действие: cancel | enable → is_canceled True/False */
    subscriptionAction: z.string().optional().default('cancel'),
    /** Сообщение при пустом коде подписки */
    subscriptionMsgEmpty: z.string().optional().default('Укажите код покупки подписки'),
    /** Сообщение при ошибке API управления подпиской */
    subscriptionMsgError: z.string().optional().default('Не удалось изменить автопродление. Проверьте код покупки.'),
    /** Выход «Пустой код» */
    subscriptionEmptyTarget: z.string().optional().default(''),
    /** Выход «Ошибка» */
    subscriptionErrorTarget: z.string().optional().default(''),
    /** Переменная для целого баланса звёзд бота (get_star_balance) */
    saveStarBalanceTo: z.string().optional().default('star_balance'),
    /** Текст при ошибке getMyStarBalance */
    balanceMsgError: z.string().optional().default('Не удалось получить баланс звёзд'),
    /** Выход «Ошибка» get_star_balance */
    balanceErrorTarget: z.string().optional().default(''),
  }),
});

/** Тип узла бота */
export type Node = z.infer<typeof nodeSchema>;
