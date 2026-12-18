/**
 * @fileoverview Данные по умолчанию для нод — серверная копия для MCP/bot-tools
 * @module lib/bot-tools/node-presets
 */

import type { Node } from '@shared/schema';

/** Базовые поля dynamicButtons без зависимости от client */
const DEFAULT_DYNAMIC_BUTTONS = {
  sourceVariable: '',
  arrayPath: '',
  textTemplate: '{name}',
  callbackTemplate: 'project_{id}',
  /** По умолчанию нажатие не меняет клавиатуру. */
  afterClick: 'keep' as const,
  styleMode: 'none' as const,
  styleField: '',
  styleTemplate: '',
  columns: 2,
};

/**
 * Возвращает data по умолчанию для типа ноды
 * @param type - Тип ноды
 * @returns Объект data для инициализации
 */
export function getNodePresetData(type: Node['type']): Record<string, unknown> {
  const defaults: Partial<Record<Node['type'], any>> = {
    message: {
      messageText: 'Новое сообщение',
      keyboardType: 'none',
      buttons: [],
      markdown: false,
      oneTimeKeyboard: false,
      resizeKeyboard: true,
      saveMessageIdTo: ''
    },
    sticker: {
      stickerUrl: '',
      stickerFileId: '',
      messageText: 'Стикер',
      keyboardType: 'none',
      buttons: [],
      markdown: false,
      oneTimeKeyboard: false,
      resizeKeyboard: true
    },
    voice: {
      voiceUrl: '',
      duration: 0,
      messageText: 'Голосовое сообщение',
      keyboardType: 'none',
      buttons: [],
      markdown: false,
      oneTimeKeyboard: false,
      resizeKeyboard: true
    },
    animation: {
      animationUrl: '',
      duration: 0,
      width: 0,
      height: 0,
      mediaCaption: '',
      messageText: 'Анимация',
      keyboardType: 'none',
      buttons: [],
      markdown: false,
      oneTimeKeyboard: false,
      resizeKeyboard: true
    },
    location: {
      latitude: 55.7558,
      longitude: 37.6176,
      title: 'Москва',
      address: 'Москва, Россия',
      foursquareId: '',
      foursquareType: '',
      messageText: 'Местоположение',
      keyboardType: 'none',
      buttons: [],
      markdown: false,
      oneTimeKeyboard: false,
      resizeKeyboard: true
    },
    contact: {
      phoneNumber: '+7 (999) 123-45-67',
      firstName: 'Имя',
      lastName: 'Фамилия',
      userId: 0,
      vcard: '',
      messageText: 'Контакт',
      keyboardType: 'none',
      buttons: [],
      markdown: false,
      oneTimeKeyboard: false,
      resizeKeyboard: true
    },
    start: {
      command: '/start',
      description: 'Запустить бота',
      messageText: 'Привет! Добро пожаловать!',
      keyboardType: 'none',
      buttons: [],
      markdown: false,
      oneTimeKeyboard: false,
      resizeKeyboard: true,
      showInMenu: true,
      isPrivateOnly: false,
      requiresAuth: false,
      adminOnly: false,
      synonyms: []
    },
    command: {
      command: '/custom',
      description: 'Новая команда',
      messageText: 'Команда выполнена',
      keyboardType: 'none',
      buttons: [],
      markdown: false,
      oneTimeKeyboard: false,
      resizeKeyboard: true,
      showInMenu: true,
      isPrivateOnly: false,
      requiresAuth: false,
      adminOnly: false,
      synonyms: []
    },
    command_trigger: {
      command: '/start',
      description: '',
      autoTransitionTo: '',
      showInMenu: false,
      isPrivateOnly: false,
      requiresAuth: false,
      adminOnly: false,
      /** Переменная для аргументов команды */
      saveCommandArgsTo: '',
    },
    text_trigger: {
      textSynonyms: [],
      textMatchType: 'exact',
      autoTransitionTo: '',
      isPrivateOnly: false,
      requiresAuth: false,
      adminOnly: false
    },
    pin_message: {
      command: '/pin_message',
      synonyms: ['закрепить', 'прикрепить', 'зафиксировать'],
      disableNotification: false,
      targetMessageId: '',
      messageIdSource: 'last_message',
      variableName: ''
    },
    unpin_message: {
      command: '/unpin_message',
      synonyms: ['открепить', 'отцепить', 'убрать закрепление'],
      targetMessageId: '',
      messageIdSource: 'last_message',
      variableName: ''
    },
    delete_message: {
      messageIdSource: 'current_message',
      messageIdManual: '',
      lastNCount: '',
      chatIdSource: 'current_chat',
      chatIdManual: '',
      ignoreErrors: true,
      bulkDelete: false,
      bulkMessageIdsVariable: '',
    },
    forward_message: {
      command: '',
      synonyms: [],
      sourceMessageId: '',
      sourceMessageIdSource: 'current_message',
      sourceMessageNodeId: '',
      sourceMessageVariableName: '',
      targetChatId: '',
      targetChatIdSource: 'manual',
      targetChatVariableName: '',
      targetChatTargets: [],
      disableNotification: false
    },
    ban_user: {
      command: '/ban_user',
      synonyms: ['забанить', 'заблокировать', 'бан'],
      reason: 'Нарушение правил группы',
      untilDate: 0,
      targetUserId: '',
      userIdSource: 'last_message',
      userVariableName: ''
    },
    unban_user: {
      command: '/unban_user',
      synonyms: ['разбанить', 'разблокировать', 'unbан'],
      targetUserId: '',
      userIdSource: 'last_message',
      userVariableName: ''
    },
    mute_user: {
      command: '/mute_user',
      synonyms: ['замутить', 'заглушить', 'мут'],
      reason: 'Нарушение правил группы',
      duration: 3600,
      canSendMessages: false,
      canSendAudios: false,
      canSendDocuments: false,
      canSendPhotos: false,
      canSendVideos: false,
      canSendVideoNotes: false,
      canSendVoiceNotes: false,
      canReactToMessages: false,
      canSendPolls: false,
      canSendOtherMessages: false,
      canAddWebPagePreviews: false,
      canChangeGroupInfo: false,
      canInviteUsers2: false,
      canPinMessages2: false,
      targetUserId: '',
      userIdSource: 'last_message',
      userVariableName: ''
    },
    unmute_user: {
      command: '/unmute_user',
      synonyms: ['размутить', 'разглушить', 'анмут'],
      targetUserId: '',
      userIdSource: 'last_message',
      userVariableName: ''
    },
    kick_user: {
      userIdSource: 'current_user',
      userIdManual: '',
      userVariableName: '',
      chatIdSource: 'current_chat',
      chatIdManual: '',
      ignoreErrors: true,
    },
    promote_user: {
      command: '/promote_user',
      synonyms: ['повысить', 'назначить админом', 'промоут'],
      canChangeInfo: false,
      canDeleteMessages: true,
      canBanUsers: false,
      canInviteUsers: true,
      canPinMessages: true,
      canAddAdmins: false,
      canRestrictMembers: false,
      canPromoteMembers: false,
      canManageVideoChats: false,
      canManageTopics: false,
      isAnonymous: false,
      targetUserId: '',
      userIdSource: 'last_message',
      userVariableName: ''
    },
    demote_user: {
      command: '/demote_user',
      synonyms: ['понизить', 'снять с админки', 'демоут'],
      targetUserId: '',
      userIdSource: 'last_message',
      userVariableName: ''
    },
    admin_rights: {
      command: '/admin_rights',
      description: 'Управление правами администратора',
      synonyms: ['права админа', 'изменить права', 'админ права', 'тг права', 'права'],
      adminUserIdSource: 'last_message',
      adminChatIdSource: 'current_chat',
      keyboardType: 'inline',
      buttons: [
        { id: 'perm_change_info', text: '🏷️ Изменение профиля', action: 'command', target: 'toggle_change_info', skipDataCollection: false, hideAfterClick: false },
        { id: 'perm_delete_messages', text: '🗑️ Удаление сообщений', action: 'command', target: 'toggle_delete_messages', skipDataCollection: false, hideAfterClick: false },
        { id: 'perm_restrict_members', text: '🚫 Блокировка участников', action: 'command', target: 'toggle_restrict_members', skipDataCollection: false, hideAfterClick: false },
        { id: 'perm_invite_users', text: '📨 Приглашение участников', action: 'command', target: 'toggle_invite_users', skipDataCollection: false, hideAfterClick: false },
        { id: 'perm_pin_messages', text: '📌 Закрепление сообщений', action: 'command', target: 'toggle_pin_messages', skipDataCollection: false, hideAfterClick: false },
        { id: 'perm_manage_video_chats', text: '🎥 Управление видеочатами', action: 'command', target: 'toggle_manage_video_chats', skipDataCollection: false, hideAfterClick: false },
        { id: 'perm_anonymous', text: '🔒 Анонимность', action: 'command', target: 'toggle_anonymous', skipDataCollection: false, hideAfterClick: false },
        { id: 'perm_promote_members', text: '👑 Назначение администраторов', action: 'command', target: 'toggle_promote_members', skipDataCollection: false, hideAfterClick: false }
      ],
      can_manage_chat: false,
      can_post_messages: false,
      can_edit_messages: false,
      can_delete_messages: true,
      can_post_stories: false,
      can_edit_stories: false,
      can_delete_stories: false,
      can_manage_video_chats: false,
      can_restrict_members: false,
      can_promote_members: false,
      can_change_info: false,
      can_invite_users: true,
      can_pin_messages: true,
      can_manage_topics: false,
      is_anonymous: false,
      can_manage_direct_messages: false,
      can_manage_tags: false,
      can_send_welcome_messages: false
    },
    broadcast: {
      enableConfirmation: true,
      confirmationText: 'Отправить рассылку всем пользователям?',
      successMessage: '✅ Рассылка отправлена!',
      errorMessage: '❌ Ошибка рассылки'
    },
    photo: {
      messageText: '',
      keyboardType: 'none',
      buttons: []
    },
    video: {
      messageText: '',
      keyboardType: 'none',
      buttons: []
    },
    audio: {
      messageText: '',
      keyboardType: 'none',
      buttons: []
    },
    document: {
      messageText: '',
      keyboardType: 'none',
      buttons: []
    },
    keyboard: {
      keyboardType: 'inline',
      buttons: [],
      enableDynamicButtons: false,
      dynamicButtons: { ...DEFAULT_DYNAMIC_BUTTONS },
    },
    input: {
      inputType: 'any',
      inputVariable: '',
      inputTargetNodeId: '',
      appendVariable: false,
      saveToDatabase: false,
      inputPrompt: 'Введите ответ',
      inputRequired: true
    },
    condition: {
      variable: '',
      branches: [
        { id: 'branch_filled', label: 'Да, заполнено', operator: 'filled', value: '' },
        { id: 'else', label: 'Нет', operator: 'else', value: '' },
      ],
    },
    set_variable: {
      assignments: [{ id: 'assign_1', variable: '', value: '', mode: 'text' }],
      autoTransitionTo: '',
      enableAutoTransition: false,
    },
    client_auth: {
      sessionName: 'user_session',
      sessionCreated: false
    },
    media: {
      mediaMode: 'single',
      mediaItems: [],
      attachedMedia: [],
      enableAutoTransition: false,
      autoTransitionTo: '',
      saveMessageIdTo: ''
    },
    managed_bot_updated_trigger: {
      saveBotIdTo: 'bot_id',
      saveBotUsernameTo: 'bot_username',
      saveBotNameTo: 'bot_name',
      saveCreatorIdTo: 'creator_id',
      saveCreatorUsernameTo: 'creator_username',
      filterByUserId: '',
      autoTransitionTo: '',
    },
    schedule_trigger: {
      rules: [{ mode: 'interval', intervalMinutes: 5 }],
      timezone: 'Europe/Moscow',
      autoTransitionTo: '',
      runOnStart: false,
      enabled: true,
      maxConcurrent: 1,
    },
    api_trigger: {
      apiMethod: 'POST',
      apiPath: '/hook',
      apiSecretToken: '',
      apiSaveBodyTo: 'body',
      apiSaveQueryTo: '',
      apiSaveHeadersTo: '',
      apiParseJson: true,
      autoTransitionTo: '',
    },
    api_response: {
      apiResponseStatusCode: 200,
      apiResponseBody: '{"ok":true}',
      apiResponseContentType: 'application/json',
      apiResponseHeaders: [],
      autoTransitionTo: '',
    },
    get_managed_bot_token: {
      botIdSource: 'variable',
      botIdVariable: 'bot_id',
      botIdManual: '',
      saveTokenTo: 'bot_token',
      saveErrorTo: '',
      autoTransitionTo: '',
    },
    answer_callback_query: {
      /** Текст уведомления (0–200 символов) */
      callbackNotificationText: '',
      /** Показать как алерт (true) или тост (false) */
      callbackShowAlert: false,
      /** Время кеширования ответа в секундах */
      callbackCacheTime: 0,
    },
    edit_message: {
      /** Режим редактирования: 'text' | 'markup' | 'both' */
      editMode: 'text',
      /** Новый текст сообщения */
      editMessageText: '',
      /** Режим форматирования: 'html' | 'markdown' | 'none' */
      editFormatMode: 'none',
      /** Источник ID сообщения */
      editMessageIdSource: 'current_message',
      /** Имя переменной с ID сообщения */
      editMessageIdVariable: '',
      /** ID сообщения вручную */
      editMessageIdManual: '',
      /** Источник ID чата */
      editChatIdSource: 'current_chat',
      /** Имя переменной с ID чата */
      editChatIdVariable: '',
      /** ID чата вручную */
      editChatIdManual: '',
      /** Убрать клавиатуру */
      editRemoveKeyboard: false,
      /** Новые кнопки */
      editButtons: [],
      /** Тип клавиатуры */
      editKeyboardType: 'inline',
    },
    psql_query: {
      /** SQL-запрос к базе данных */
      query: '',
      /** Переменная для сохранения результата */
      saveResultTo: '',
      /** Формат результата */
      resultFormat: 'first_row',
      /** Шаблон строки для формата text */
      textTemplate: '',
      /** ID следующего узла */
      autoTransitionTo: '',
      /** Включить автопереход */
      enableAutoTransition: false,
      /** Источник подключения к БД: env — своя переменная бота (builtin только с PSQL_BUILTIN_ENABLED) */
      connectionSource: 'env',
      /** Переменная окружения бота для подключения */
      connectionEnvVar: '',
      /** Connection string для ручного ввода */
      connectionString: '',
    },
    loop: {
      /** Имя переменной с массивом */
      sourceVariable: '',
      /** Имя переменной для текущего элемента */
      itemVariable: 'item',
      /** Имя переменной для индекса итерации */
      indexVariable: 'index',
      /** Параллельное выполнение */
      parallel: false,
      /** Пауза между итерациями в секундах */
      delaySeconds: 0,
      /** Максимум итераций (0 = без лимита) */
      maxIterations: 0,
      /** ID первой ноды тела цикла */
      autoTransitionTo: '',
      /** ID ноды после завершения цикла */
      afterLoopTo: '',
      /** Включить автопереход в тело */
      enableAutoTransition: true,
      /** Кнопки (для совместимости) */
      buttons: [],
      /** Тип клавиатуры (для совместимости) */
      keyboardType: 'none',
      /** Текст сообщения (для совместимости) */
      messageText: '',
    },
    parallel_split: {
      /** Ветки параллельного запуска */
      parallelBranches: [
        { id: 'pbranch_1', label: 'Ветка 1', target: '' },
        { id: 'pbranch_2', label: 'Ветка 2', target: '' },
      ],
      /** Лимит одновременных веток */
      maxConcurrent: 5,
      /** Не ждать завершения веток */
      awaitAll: false,
      /** Защита от двойного запуска */
      skipIfRunning: true,
    },
    bot_table: {
      /** Имя таблицы */
      tableName: '',
      /** Операция: read, insert, update, upsert, delete, count, sum, max, min, avg, distinct, delete_all */
      operation: 'read',
      /** Условия WHERE */
      where: [],
      /** Обновления полей */
      updates: [],
      /** Данные строки */
      row: {},
      /** Ключ для upsert */
      key: '',
      /** Поведение при конфликте */
      onConflict: 'ignore',
      /** Переменная для результата */
      saveResultTo: '',
      /** Формат результата */
      resultFormat: 'first_row',
      /** Колонки для возврата */
      returnColumns: [],
      /** Сортировка */
      orderBy: '',
      /** Направление сортировки */
      orderDirection: 'desc',
      /** Лимит строк */
      limit: 0,
      /** Колонка для агрегации (sum, max, min, avg, distinct) */
      aggregateColumn: '',
      /** Смещение строк (для пагинации) */
      offset: 0,
      /** ID следующего узла */
      autoTransitionTo: '',
      /** Включить автопереход */
      enableAutoTransition: false,
      /** Вернуть ID вставленной строки (для insert/upsert) */
      returnInsertedId: false,
    },
    delay: {
      /** Задержка в секундах (поддерживает {переменные}) */
      seconds: '3',
      /** Единица измерения времени */
      unit: 'seconds',
      /** Режим: blocking — пауза, background — фоновый таймер */
      mode: 'blocking',
      /** ID следующего узла */
      autoTransitionTo: '',
      /** Включить автопереход */
      enableAutoTransition: false,
    },
    code: {
      /** Python-код пользователя */
      code: '',
      /** ID следующего узла */
      autoTransitionTo: '',
      /** Включить автопереход */
      enableAutoTransition: false,
    },
    userbot_edit_trigger: {
      /** Сущность (чат/канал) для отслеживания */
      userbotEntity: '',
      /** Тип фильтра: any, contains, regex */
      filterType: 'any',
      /** Значение фильтра */
      filterValue: '',
      /** Переменная для текста отредактированного сообщения */
      saveTextTo: 'edit_text',
      /** Переменная для ID сообщения */
      saveMessageIdTo: 'edit_msg_id',
      /** Переменная для ID чата (опционально) */
      saveChatIdTo: '',
      /** Переменная для ID отправителя (опционально) */
      saveSenderIdTo: '',
      /** ID следующего узла */
      autoTransitionTo: '',
    },
    comment: {
      /** Текст комментария */
      messageText: '',
      /** Цвет заметки */
      commentColor: 'yellow',
    },
    send_invoice: {
      /** Название товара */
      invoiceTitle: 'Товар',
      /** Описание товара */
      invoiceDescription: 'Описание товара',
      /** Цена (fallback) */
      invoiceAmount: '1',
      /** Строки LabeledPrice */
      invoicePrices: [] as Array<{ id: string; label: string; amount: string }>,
      /** Валюта */
      invoiceCurrency: 'XTR',
      /** Источник токена при фиате */
      invoiceProviderSource: 'inline',
      /** Токен в ноде */
      invoiceProviderToken: '',
      /** Env-ключ токена */
      invoiceProviderTokenEnv: 'PAYMENT_PROVIDER_TOKEN',
      /** Запросить имя (фиат) */
      invoiceNeedName: false,
      /** Запросить email (фиат) */
      invoiceNeedEmail: false,
      /** Запросить телефон (фиат) */
      invoiceNeedPhone: false,
      /** Запросить адрес доставки */
      invoiceNeedShipping: false,
      /** Гибкая цена доставки */
      invoiceIsFlexible: false,
      /** Телефон провайдеру */
      invoiceSendPhoneToProvider: false,
      /** Email провайдеру */
      invoiceSendEmailToProvider: false,
      /** Защита контента счёта */
      invoiceProtectContent: false,
      /** Макс. чаевые */
      invoiceMaxTipAmount: '',
      /** Предложенные чаевые */
      invoiceSuggestedTipAmounts: '',
      /** provider_data JSON */
      invoiceProviderData: '',
      /** start_parameter */
      invoiceStartParameter: '',
      /** URL картинки */
      invoicePhotoUrl: '',
      invoicePhotoSize: '',
      invoicePhotoWidth: '',
      invoicePhotoHeight: '',
      invoiceMessageThreadId: '',
      invoiceDirectMessagesTopicId: '',
      invoiceDisableNotification: false,
      invoiceReplyToMessageId: '',
      invoiceMessageEffectId: '',
      invoiceAllowPaidBroadcast: false,
      invoiceSuggestedPostParams: '',
      /** Скрытая метка покупки */
      invoicePayload: '',
      /** Переменная для суммы */
      savePaymentAmountTo: '',
      /** Переменная для кода покупки */
      savePaymentChargeIdTo: '',
      /** Переменная для имени покупателя */
      saveOrderNameTo: '',
      /** Переменная для email покупателя */
      saveOrderEmailTo: '',
      /** Переменная для телефона покупателя */
      saveOrderPhoneTo: '',
      /** ID следующего узла после оплаты */
      autoTransitionTo: '',
      /** Включить автопереход после оплаты */
      enableAutoTransition: false,
      /**
       * Встроенные кнопки — hoist вынесет в отдельный keyboard при записи через MCP.
       * На холсте пара создаётся сразу при drag/click.
       */
      keyboardType: 'inline',
      buttons: [
        {
          id: 'invoice_pay',
          text: 'Оплатить ⭐',
          action: 'pay',
          buttonType: 'normal',
          skipDataCollection: true,
          hideAfterClick: false,
        },
      ],
    },
    create_invoice_link: {
      /** Название товара */
      invoiceTitle: 'Товар',
      /** Описание товара */
      invoiceDescription: 'Описание товара',
      /** Цена (fallback) */
      invoiceAmount: '1',
      /** Строки LabeledPrice */
      invoicePrices: [] as Array<{ id: string; label: string; amount: string }>,
      /** Валюта */
      invoiceCurrency: 'XTR',
      /** Источник токена при фиате */
      invoiceProviderSource: 'inline',
      /** Токен в ноде */
      invoiceProviderToken: '',
      /** Env-ключ токена */
      invoiceProviderTokenEnv: 'PAYMENT_PROVIDER_TOKEN',
      /** Запросить имя (фиат) */
      invoiceNeedName: false,
      /** Запросить email (фиат) */
      invoiceNeedEmail: false,
      /** Запросить телефон (фиат) */
      invoiceNeedPhone: false,
      invoiceNeedShipping: false,
      invoiceIsFlexible: false,
      invoiceSendPhoneToProvider: false,
      invoiceSendEmailToProvider: false,
      invoiceMaxTipAmount: '',
      invoiceSuggestedTipAmounts: '',
      invoiceProviderData: '',
      /** Подписка на 30 дней (только createInvoiceLink + XTR) */
      invoiceSubscription: false,
      /** URL картинки */
      invoicePhotoUrl: '',
      invoicePhotoSize: '',
      invoicePhotoWidth: '',
      invoicePhotoHeight: '',
      /** Скрытая метка покупки */
      invoicePayload: '',
      /** Куда сохранить ссылку */
      saveInvoiceLinkTo: 'invoice_url',
      /** Переменная для суммы после оплаты */
      savePaymentAmountTo: '',
      /** Переменная для кода покупки после оплаты */
      savePaymentChargeIdTo: '',
      /** Переменная для имени покупателя */
      saveOrderNameTo: '',
      /** Переменная для email покупателя */
      saveOrderEmailTo: '',
      /** Переменная для телефона покупателя */
      saveOrderPhoneTo: '',
      /** Сразу после создания ссылки */
      autoTransitionTo: '',
      /** Включить переход после создания */
      enableAutoTransition: false,
      /** После оплаты по ссылке */
      afterPaymentTo: '',
    },
    successful_payment_trigger: {
      /** Фильтр метки: all | exact | starts_with */
      payloadFilter: 'all',
      /** Значение метки для exact / starts_with */
      payloadValue: '',
      /** Переменная для суммы оплаты */
      savePaymentAmountTo: 'payment_amount',
      /** Переменная для кода покупки */
      savePaymentChargeIdTo: 'payment_charge_id',
      /** ID следующего узла */
      autoTransitionTo: '',
      /** Включить автопереход (у триггеров обычно не нужен) */
      enableAutoTransition: false,
    },
    refund_stars: {
      /** Источник user_id */
      refundUserSource: 'current_user',
      /** ID пользователя при custom */
      refundUserId: '',
      /** Код покупки */
      refundChargeId: '',
      /** Игнорировать ошибки */
      ignoreErrors: false,
      /** Сообщение при пустом коде */
      refundMsgEmpty: 'Пожалуйста, укажите код покупки: /back КОД',
      /** Сообщение: код не найден */
      refundMsgNotFound: 'Такой код покупки не найден. Проверьте данные и попробуйте снова.',
      /** Сообщение: уже возвращено */
      refundMsgAlreadyRefunded: 'За эту покупку уже ранее был произведён возврат.',
      /** Выход «Пустой код» */
      refundEmptyTarget: '',
      /** Выход «Код не найден» */
      refundNotFoundTarget: '',
      /** Выход «Уже возвращён» */
      refundAlreadyRefundedTarget: '',
      /** ID следующего узла после возврата */
      autoTransitionTo: '',
      /** Включить автопереход */
      enableAutoTransition: false,
      keyboardType: 'none',
      buttons: [],
    },
    edit_star_subscription: {
      /** Источник user_id */
      subscriptionUserSource: 'current_user',
      /** ID при custom */
      subscriptionUserId: '',
      /** Код покупки подписки */
      subscriptionChargeId: '',
      /** cancel | enable */
      subscriptionAction: 'cancel',
      /** Игнорировать ошибки */
      ignoreErrors: false,
      /** Текст пустого кода */
      subscriptionMsgEmpty: 'Укажите код покупки подписки',
      /** Текст ошибки */
      subscriptionMsgError: 'Не удалось изменить автопродление. Проверьте код покупки.',
      /** Выход пустого кода */
      subscriptionEmptyTarget: '',
      /** Выход ошибки */
      subscriptionErrorTarget: '',
      /** Успех */
      autoTransitionTo: '',
      enableAutoTransition: false,
      keyboardType: 'none',
      buttons: [],
    },
    get_star_balance: {
      /** Переменная для целого amount */
      saveStarBalanceTo: 'star_balance',
      /** Игнорировать ошибки */
      ignoreErrors: false,
      /** Текст ошибки */
      balanceMsgError: 'Не удалось получить баланс звёзд',
      /** Выход ошибки */
      balanceErrorTarget: '',
      /** Успех */
      autoTransitionTo: '',
      enableAutoTransition: false,
      keyboardType: 'none',
      buttons: [],
    },
  };
  return structuredClone(defaults[type] ?? {});
}
