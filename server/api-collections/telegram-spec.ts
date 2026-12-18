/** @fileoverview Общая спецификация Telegram Bot API 10.5 для каталога операций конструктора. */

/** Описание OpenAPI без токена бота и проектных настроек видимости полей. */
export const telegramDocument: Record<string, unknown> = {
  "info": {
    "title": "Telegram Bot API",
    "version": "10.5",
    "description": "Telegram Bot API 10.5 - Interactive Swagger/OpenAPI documentation"
  },
  "tags": [
    {
      "name": "Bot Info"
    },
    {
      "name": "Updates"
    },
    {
      "name": "Messages"
    },
    {
      "name": "Edit"
    },
    {
      "name": "Media"
    },
    {
      "name": "Payments"
    },
    {
      "name": "Polls"
    },
    {
      "name": "Callbacks"
    },
    {
      "name": "Chat"
    },
    {
      "name": "Admin"
    },
    {
      "name": "Forum"
    },
    {
      "name": "Files"
    },
    {
      "name": "Other"
    },
    {
      "name": "Games"
    },
    {
      "name": "Stickers"
    },
    {
      "name": "Business"
    },
    {
      "name": "Stories"
    },
    {
      "name": "Rich"
    },
    {
      "name": "Ephemeral"
    },
    {
      "name": "Widgets"
    }
  ],
  "paths": {
    "/close": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Закрывает бот перед перемещением на другой сервер.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "operationId": "close",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#close",
          "description": "Official documentation"
        }
      }
    },
    "/getMe": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Возвращает информацию о боте (BotFullInfo с Bot API 10.5).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {
                      "type": "object",
                      "properties": {
                        "id": {
                          "type": "integer",
                          "description": "Уникальный числовой идентификатор бота в Telegram."
                        }
                      }
                    }
                  }
                }
              }
            },
            "description": "OK — result: BotFullInfo"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "operationId": "getMe",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getme",
          "description": "Official documentation"
        }
      }
    },
    "/logOut": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Выходит из облачного Bot API сервера.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "operationId": "logOut",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#logout",
          "description": "Official documentation"
        }
      }
    },
    "/getChat": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Получает информацию о чате.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: ChatFullInfo"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          }
        ],
        "operationId": "getChat",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getchat",
          "description": "Official documentation"
        }
      }
    },
    "/getFile": {
      "post": {
        "tags": [
          "Files"
        ],
        "summary": "Получает информацию о файле для скачивания.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: File"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "file_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "File ID файла"
          }
        ],
        "operationId": "getFile",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getfile",
          "description": "Official documentation"
        }
      }
    },
    "/sendDice": {
      "post": {
        "tags": [
          "Media"
        ],
        "summary": "Отправляет кубик (🎲). Поддерживаемые emoji: 🎲 🎯 🏀 ⚽ 🎰 🎳",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "emoji",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Эмодзи: 🎲 (по умолчанию), 🎯, 🏀, ⚽, 🎰, 🎳"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendDice",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#senddice",
          "description": "Official documentation"
        }
      }
    },
    "/sendGame": {
      "post": {
        "tags": [
          "Games"
        ],
        "summary": "Отправляет игру.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "game_short_name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Короткое название игры"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "sendGame",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendgame",
          "description": "Official documentation"
        }
      }
    },
    "/sendGift": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Отправляет подарок пользователю или чату.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID пользователя (user_id или chat_id)"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username (альтернатива user_id)"
          },
          {
            "in": "query",
            "name": "gift_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID подарка"
          },
          {
            "in": "query",
            "name": "pay_for_upgrade",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Оплатить улучшение подарка"
          },
          {
            "in": "query",
            "name": "text",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Текст сообщения с подарком (0-255)"
          },
          {
            "in": "query",
            "name": "text_parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Режим парсинга текста: HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "text_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          }
        ],
        "operationId": "sendGift",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendgift",
          "description": "Official documentation"
        }
      }
    },
    "/sendPoll": {
      "post": {
        "tags": [
          "Polls"
        ],
        "summary": "Отправляет опрос.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "question",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Вопрос (1-300 символов)"
          },
          {
            "in": "query",
            "name": "question_parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Режим парсинга вопроса: HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "question_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity для вопроса"
          },
          {
            "in": "query",
            "name": "options",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of InputPollOption"
            },
            "required": true,
            "description": "JSON массив InputPollOption [{\"text\":\"Option 1\"},{\"text\":\"Option 2\"}]"
          },
          {
            "in": "query",
            "name": "is_anonymous",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Анонимный опрос (по умолчанию true)"
          },
          {
            "in": "query",
            "name": "type",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "quiz или regular"
          },
          {
            "in": "query",
            "name": "allows_multiple_answers",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить несколько ответов"
          },
          {
            "in": "query",
            "name": "allows_revoting",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить переголосование (Bot API 9.6)"
          },
          {
            "in": "query",
            "name": "shuffle_options",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Перемешать варианты (Bot API 9.6)"
          },
          {
            "in": "query",
            "name": "allow_adding_options",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить добавление вариантов (Bot API 9.6)"
          },
          {
            "in": "query",
            "name": "hide_results_until_closes",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Скрыть результаты до закрытия (Bot API 9.6)"
          },
          {
            "in": "query",
            "name": "members_only",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Только для участников (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "country_codes",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of String"
            },
            "required": false,
            "description": "JSON массив кодов стран (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "correct_option_ids",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of Integer"
            },
            "required": false,
            "description": "JSON массив ID правильных ответов (для quiz), например [0]"
          },
          {
            "in": "query",
            "name": "explanation",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Объяснение правильного ответа (для quiz)"
          },
          {
            "in": "query",
            "name": "explanation_parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Режим парсинга объяснения"
          },
          {
            "in": "query",
            "name": "explanation_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity для объяснения"
          },
          {
            "in": "query",
            "name": "explanation_media",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputPollMedia"
            },
            "required": false,
            "description": "JSON объект InputPollMedia (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "open_period",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Время открытого опроса в секундах (5-2628000)"
          },
          {
            "in": "query",
            "name": "close_date",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Unix timestamp закрытия опроса"
          },
          {
            "in": "query",
            "name": "is_closed",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Сразу закрыть опрос"
          },
          {
            "in": "query",
            "name": "description",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Описание опроса (0-1024 символа, Bot API 9.6)"
          },
          {
            "in": "query",
            "name": "description_parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Режим парсинга описания: HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "description_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity для описания"
          },
          {
            "in": "query",
            "name": "media",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputPollMedia"
            },
            "required": false,
            "description": "JSON объект InputPollMedia — медиа опроса (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendPoll",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendpoll",
          "description": "Official documentation"
        }
      }
    },
    "/stopPoll": {
      "post": {
        "tags": [
          "Polls"
        ],
        "summary": "Останавливает опрос.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Poll"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID сообщения с опросом"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "stopPoll",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#stoppoll",
          "description": "Official documentation"
        }
      }
    },
    "/editStory": {
      "post": {
        "tags": [
          "Stories"
        ],
        "summary": "Редактирует историю от имени бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Story"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "story_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID истории"
          },
          {
            "in": "query",
            "name": "content",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputStoryContent"
            },
            "required": true,
            "description": "JSON объект InputStoryContent"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новая подпись"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "areas",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of StoryArea"
            },
            "required": false,
            "description": "JSON массив StoryArea"
          }
        ],
        "operationId": "editStory",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editstory",
          "description": "Official documentation"
        }
      }
    },
    "/getMyName": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Возвращает имя бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: BotName"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "language_code",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Код языка (IETF tag)"
          }
        ],
        "operationId": "getMyName",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getmyname",
          "description": "Official documentation"
        }
      }
    },
    "/leaveChat": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Покидает чат.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          }
        ],
        "operationId": "leaveChat",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#leavechat",
          "description": "Official documentation"
        }
      }
    },
    "/postStory": {
      "post": {
        "tags": [
          "Stories"
        ],
        "summary": "Публикует историю от имени бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Story"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "content",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputStoryContent"
            },
            "required": true,
            "description": "JSON объект InputStoryContent"
          },
          {
            "in": "query",
            "name": "active_period",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Период активности в секундах: 21600, 43200, 86400 или 172800"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Подпись (0-2048)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "areas",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of StoryArea"
            },
            "required": false,
            "description": "JSON массив StoryArea"
          },
          {
            "in": "query",
            "name": "post_to_chat_page",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Опубликовать на странице чата"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          }
        ],
        "operationId": "postStory",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#poststory",
          "description": "Official documentation"
        }
      }
    },
    "/sendAudio": {
      "post": {
        "tags": [
          "Media"
        ],
        "summary": "Отправляет аудио.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "audio",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": true,
            "description": "URL аудио или file_id"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Подпись (0-1024)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "duration",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Длительность в секундах"
          },
          {
            "in": "query",
            "name": "performer",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Исполнитель"
          },
          {
            "in": "query",
            "name": "title",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Название"
          },
          {
            "in": "query",
            "name": "thumbnail",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": false,
            "description": "URL обложки или file_id"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendAudio",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendaudio",
          "description": "Official documentation"
        }
      }
    },
    "/sendPhoto": {
      "post": {
        "tags": [
          "Media"
        ],
        "summary": "Отправляет фото.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "photo",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": true,
            "description": "URL фото или file_id"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Подпись (0-1024)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity для подписи"
          },
          {
            "in": "query",
            "name": "show_caption_above_media",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать подпись над фото"
          },
          {
            "in": "query",
            "name": "has_spoiler",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Скрыть контент (спойлер)"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Отправить без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendPhoto",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendphoto",
          "description": "Official documentation"
        }
      }
    },
    "/sendVenue": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Отправляет место (venue).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "latitude",
            "schema": {
              "type": "number"
            },
            "required": true,
            "description": "Широта"
          },
          {
            "in": "query",
            "name": "longitude",
            "schema": {
              "type": "number"
            },
            "required": true,
            "description": "Долгота"
          },
          {
            "in": "query",
            "name": "title",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название места"
          },
          {
            "in": "query",
            "name": "address",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Адрес места"
          },
          {
            "in": "query",
            "name": "foursquare_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Foursquare ID"
          },
          {
            "in": "query",
            "name": "foursquare_type",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Foursquare тип места"
          },
          {
            "in": "query",
            "name": "google_place_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Google Places ID"
          },
          {
            "in": "query",
            "name": "google_place_type",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Google Places тип места"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters (для каналов)"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendVenue",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendvenue",
          "description": "Official documentation"
        }
      }
    },
    "/sendVideo": {
      "post": {
        "tags": [
          "Media"
        ],
        "summary": "Отправляет видео.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "video",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": true,
            "description": "URL видео или file_id"
          },
          {
            "in": "query",
            "name": "duration",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Длительность в секундах"
          },
          {
            "in": "query",
            "name": "width",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Ширина видео"
          },
          {
            "in": "query",
            "name": "height",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Высота видео"
          },
          {
            "in": "query",
            "name": "thumbnail",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": false,
            "description": "URL миниатюры или file_id"
          },
          {
            "in": "query",
            "name": "cover",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": false,
            "description": "Обложка видео (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "start_timestamp",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Начальная метка времени видео (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Подпись (0-1024)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "show_caption_above_media",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать подпись над видео"
          },
          {
            "in": "query",
            "name": "has_spoiler",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Скрыть контент (спойлер)"
          },
          {
            "in": "query",
            "name": "supports_streaming",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Поддержка стриминга"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendVideo",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendvideo",
          "description": "Official documentation"
        }
      }
    },
    "/sendVoice": {
      "post": {
        "tags": [
          "Media"
        ],
        "summary": "Отправляет голосовое сообщение.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "voice",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": true,
            "description": "URL голосового сообщения или file_id"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Подпись (0-1024)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "duration",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Длительность в секундах"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendVoice",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendvoice",
          "description": "Official documentation"
        }
      }
    },
    "/setMyName": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Устанавливает имя бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "example": "Мой бот",
            "required": false,
            "description": "Новое имя бота (пустая строка = удалить)"
          },
          {
            "in": "query",
            "name": "language_code",
            "schema": {
              "type": "string"
            },
            "example": "ru",
            "required": false,
            "description": "Код языка (IETF tag)"
          }
        ],
        "operationId": "setMyName",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setmyname",
          "description": "Official documentation"
        }
      }
    },
    "/getUpdates": {
      "post": {
        "tags": [
          "Updates"
        ],
        "summary": "Получает обновления. Для long polling используйте кнопку «Старт».",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Array of Update"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "offset",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Offset для следующего запроса"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Макс. количество (1-100)"
          },
          {
            "in": "query",
            "name": "timeout",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Таймаут в секундах"
          },
          {
            "in": "query",
            "name": "allowed_updates",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of String"
            },
            "required": false,
            "description": "JSON массив типов"
          }
        ],
        "operationId": "getUpdates",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getupdates",
          "description": "Official documentation"
        }
      }
    },
    "/sendWidget": {
      "post": {
        "tags": [
          "Widgets"
        ],
        "summary": "Отправляет сообщение с HTML-виджетом (Bot API 10.4).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "html",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "HTML-код виджета: 1-32768 байт, не больше 4096 байт после сжатия zlib"
          },
          {
            "in": "query",
            "name": "width",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Ширина виджета в логических пикселях (не указывайте — на всю ширину сообщения)"
          },
          {
            "in": "query",
            "name": "height",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Высота виджета в логических пикселях, 50-600 (не указывайте — по содержимому)"
          },
          {
            "in": "query",
            "name": "public_data",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Общее состояние виджета (public_data), 0-1024 байт — видно везде, где показан виджет"
          },
          {
            "in": "query",
            "name": "chat_data",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Состояние виджета в этом чате (chat_data), 0-1024 байт"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Подпись (0-1024)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity для подписи"
          },
          {
            "in": "query",
            "name": "show_caption_above_media",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать подпись над виджетом"
          },
          {
            "in": "query",
            "name": "allow_queries",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить виджету отправлять запросы боту (widget_query)"
          },
          {
            "in": "query",
            "name": "is_shared",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Создать общий виджет (shared widget) — его можно отправлять снова через sendSharedWidget"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Отправить без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendWidget",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendwidget",
          "description": "Official documentation"
        }
      }
    },
    "/setWebhook": {
      "post": {
        "tags": [
          "Updates"
        ],
        "summary": "Устанавливает вебхук.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "url",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "URL вебхука (пустая строка = удалить)"
          },
          {
            "in": "query",
            "name": "certificate",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile"
            },
            "required": false,
            "description": "Публичный ключ сертификата (для self-signed)"
          },
          {
            "in": "query",
            "name": "ip_address",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "IP адрес для вебхука"
          },
          {
            "in": "query",
            "name": "max_connections",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Макс. соединений (1-100, по умолчанию 40)"
          },
          {
            "in": "query",
            "name": "allowed_updates",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of String"
            },
            "required": false,
            "description": "JSON массив типов обновлений"
          },
          {
            "in": "query",
            "name": "drop_pending_updates",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Удалить отложенные обновления"
          },
          {
            "in": "query",
            "name": "secret_token",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Секретный токен для X-Telegram-Bot-Api-Secret-Token"
          }
        ],
        "operationId": "setWebhook",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setwebhook",
          "description": "Official documentation"
        }
      }
    },
    "/verifyChat": {
      "post": {
        "tags": [
          "Other"
        ],
        "summary": "Подтверждает чат от имени организации.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "custom_description",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Кастомное описание организации"
          },
          {
            "in": "query",
            "name": "custom_description_parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Режим парсинга описания (поддерживаются только ссылки text_link, Bot API 10.4)"
          },
          {
            "in": "query",
            "name": "custom_description_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity для описания (только text_link, Bot API 10.4)"
          }
        ],
        "operationId": "verifyChat",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#verifychat",
          "description": "Official documentation"
        }
      }
    },
    "/verifyUser": {
      "post": {
        "tags": [
          "Other"
        ],
        "summary": "Подтверждает пользователя от имени организации.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "custom_description",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Кастомное описание организации"
          },
          {
            "in": "query",
            "name": "custom_description_parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Режим парсинга описания (поддерживаются только ссылки text_link, Bot API 10.4)"
          },
          {
            "in": "query",
            "name": "custom_description_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity для описания (только text_link, Bot API 10.4)"
          }
        ],
        "operationId": "verifyUser",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#verifyuser",
          "description": "Official documentation"
        }
      }
    },
    "/copyMessage": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Копирует сообщение без ссылки на оригинал.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: MessageId"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID целевого чата"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "from_chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID исходного чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID копируемого сообщения"
          },
          {
            "in": "query",
            "name": "video_start_timestamp",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Начальная метка времени видео (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новая подпись (0-1024)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity для подписи"
          },
          {
            "in": "query",
            "name": "show_caption_above_media",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать подпись над медиа"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "copyMessage",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#copymessage",
          "description": "Official documentation"
        }
      }
    },
    "/deleteStory": {
      "post": {
        "tags": [
          "Stories"
        ],
        "summary": "Удаляет историю от имени бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "story_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID истории"
          }
        ],
        "operationId": "deleteStory",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deletestory",
          "description": "Official documentation"
        }
      }
    },
    "/repostStory": {
      "post": {
        "tags": [
          "Stories"
        ],
        "summary": "Репостит историю между бизнес-аккаунтами (Bot API 9.3).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Story"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "from_chat_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID чата, опубликовавшего историю"
          },
          {
            "in": "query",
            "name": "from_story_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID истории для репоста"
          },
          {
            "in": "query",
            "name": "active_period",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Период активности в секундах: 21600, 43200, 86400 или 172800"
          },
          {
            "in": "query",
            "name": "post_to_chat_page",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Оставить историю доступной после истечения"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент от пересылки и скриншотов"
          }
        ],
        "operationId": "repostStory",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#repoststory",
          "description": "Official documentation"
        }
      }
    },
    "/sendContact": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Отправляет контакт.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "phone_number",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Номер телефона"
          },
          {
            "in": "query",
            "name": "first_name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Имя контакта"
          },
          {
            "in": "query",
            "name": "last_name",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Фамилия"
          },
          {
            "in": "query",
            "name": "vcard",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "vCard контактных данных"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters (для каналов)"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendContact",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendcontact",
          "description": "Official documentation"
        }
      }
    },
    "/sendInvoice": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Отправляет счёт для оплаты.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "title",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название товара (1-32)"
          },
          {
            "in": "query",
            "name": "description",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Описание товара (1-255)"
          },
          {
            "in": "query",
            "name": "payload",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Полезная нагрузка"
          },
          {
            "in": "query",
            "name": "provider_token",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Токен платёжного провайдера"
          },
          {
            "in": "query",
            "name": "currency",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Валюта (XTR для Stars)"
          },
          {
            "in": "query",
            "name": "prices",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of LabeledPrice"
            },
            "required": true,
            "description": "JSON массив LabeledPrice"
          },
          {
            "in": "query",
            "name": "max_tip_amount",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Максимальная сумма чаевых"
          },
          {
            "in": "query",
            "name": "suggested_tip_amounts",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of Integer"
            },
            "required": false,
            "description": "JSON массив предлагаемых чаевых"
          },
          {
            "in": "query",
            "name": "start_parameter",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Глубокая ссылка для оплаты"
          },
          {
            "in": "query",
            "name": "provider_data",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "JSON данные для провайдера"
          },
          {
            "in": "query",
            "name": "photo_url",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "URL фото товара"
          },
          {
            "in": "query",
            "name": "photo_size",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Размер фото"
          },
          {
            "in": "query",
            "name": "photo_width",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Ширина фото"
          },
          {
            "in": "query",
            "name": "photo_height",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Высота фото"
          },
          {
            "in": "query",
            "name": "need_name",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Запросить имя пользователя"
          },
          {
            "in": "query",
            "name": "need_phone_number",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Запросить номер телефона"
          },
          {
            "in": "query",
            "name": "need_email",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Запросить email"
          },
          {
            "in": "query",
            "name": "need_shipping_address",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Запросить адрес доставки"
          },
          {
            "in": "query",
            "name": "send_phone_number_to_provider",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Отправить телефон провайдеру"
          },
          {
            "in": "query",
            "name": "send_email_to_provider",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Отправить email провайдеру"
          },
          {
            "in": "query",
            "name": "is_flexible",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Гибкая цена доставки"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters (для каналов)"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "sendInvoice",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendinvoice",
          "description": "Official documentation"
        }
      }
    },
    "/sendMessage": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Отправляет текстовое сообщение.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "title": "Куда отправить",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username. Для обычной отправки укажи чат. Можно пропустить для временного ответа на нажатие кнопки."
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (для каналов, Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "text",
            "schema": {
              "type": "string",
              "title": "Текст сообщения"
            },
            "required": true,
            "description": "Текст сообщения (1-4096 символов)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "link_preview_options",
            "schema": {
              "type": "string",
              "x-telegram-type": "LinkPreviewOptions"
            },
            "required": false,
            "description": "JSON объект LinkPreviewOptions"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Отправить без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию (0.1 Stars/сообщ.)"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters (для каналов)"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendMessage",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendmessage",
          "description": "Official documentation"
        }
      }
    },
    "/sendSticker": {
      "post": {
        "tags": [
          "Media"
        ],
        "summary": "Отправляет стикер.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "sticker",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": true,
            "description": "file_id стикера или URL"
          },
          {
            "in": "query",
            "name": "emoji",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Emoji стикера"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendSticker",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendsticker",
          "description": "Official documentation"
        }
      }
    },
    "/upgradeGift": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Улучшает обычный подарок до уникального.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "owned_gift_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID принадлежащего подарка"
          },
          {
            "in": "query",
            "name": "keep_original_details",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Сохранить исходный текст, отправителя и получателя подарка"
          },
          {
            "in": "query",
            "name": "star_count",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Stars за улучшение с баланса бизнес-аккаунта (0, если улучшение уже оплачено)"
          }
        ],
        "operationId": "upgradeGift",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#upgradegift",
          "description": "Official documentation"
        }
      }
    },
    "/copyMessages": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Копирует несколько сообщений.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Array of MessageId"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID целевого чата"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "from_chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID исходного чата"
          },
          {
            "in": "query",
            "name": "message_ids",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of Integer"
            },
            "required": true,
            "description": "JSON массив ID сообщений [1,2,3]"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "remove_caption",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Удалить подписи"
          }
        ],
        "operationId": "copyMessages",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#copymessages",
          "description": "Official documentation"
        }
      }
    },
    "/getChatGifts": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Возвращает подарки чата.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: OwnedGifts"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "exclude_unsaved",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить подарки, не сохранённые в профиле"
          },
          {
            "in": "query",
            "name": "exclude_saved",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить подарки, сохранённые в профиле"
          },
          {
            "in": "query",
            "name": "exclude_unlimited",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить подарки с неограниченным тиражом"
          },
          {
            "in": "query",
            "name": "exclude_limited_upgradable",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить лимитированные подарки, которые можно улучшить"
          },
          {
            "in": "query",
            "name": "exclude_limited_non_upgradable",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить лимитированные подарки, которые нельзя улучшить"
          },
          {
            "in": "query",
            "name": "exclude_from_blockchain",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить подарки из блокчейна TON"
          },
          {
            "in": "query",
            "name": "exclude_unique",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить уникальные подарки"
          },
          {
            "in": "query",
            "name": "sort_by_price",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Сортировать по цене, а не по дате отправки"
          },
          {
            "in": "query",
            "name": "offset",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Смещение для пагинации"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Количество (1-100)"
          }
        ],
        "operationId": "getChatGifts",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getchatgifts",
          "description": "Official documentation"
        }
      }
    },
    "/getUserGifts": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Возвращает подарки пользователя.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: OwnedGifts"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "exclude_unlimited",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить подарки с неограниченным тиражом"
          },
          {
            "in": "query",
            "name": "exclude_limited_upgradable",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить лимитированные подарки, которые можно улучшить"
          },
          {
            "in": "query",
            "name": "exclude_limited_non_upgradable",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить лимитированные подарки, которые нельзя улучшить"
          },
          {
            "in": "query",
            "name": "exclude_from_blockchain",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить подарки из блокчейна TON"
          },
          {
            "in": "query",
            "name": "exclude_unique",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить уникальные подарки"
          },
          {
            "in": "query",
            "name": "sort_by_price",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Сортировать по цене, а не по дате отправки"
          },
          {
            "in": "query",
            "name": "offset",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Смещение для пагинации"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Количество (1-100)"
          }
        ],
        "operationId": "getUserGifts",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getusergifts",
          "description": "Official documentation"
        }
      }
    },
    "/sendDocument": {
      "post": {
        "tags": [
          "Media"
        ],
        "summary": "Отправляет документ.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "document",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": true,
            "description": "URL документа или file_id"
          },
          {
            "in": "query",
            "name": "thumbnail",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": false,
            "description": "URL миниатюры или file_id"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Подпись (0-1024)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "disable_content_type_detection",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Отключить автоопределение типа контента"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendDocument",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#senddocument",
          "description": "Official documentation"
        }
      }
    },
    "/sendLocation": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Отправляет геопозицию.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "latitude",
            "schema": {
              "type": "number"
            },
            "required": true,
            "description": "Широта"
          },
          {
            "in": "query",
            "name": "longitude",
            "schema": {
              "type": "number"
            },
            "required": true,
            "description": "Долгота"
          },
          {
            "in": "query",
            "name": "horizontal_accuracy",
            "schema": {
              "type": "number"
            },
            "required": false,
            "description": "Точность в метрах (0-1500)"
          },
          {
            "in": "query",
            "name": "live_period",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Период живой локации в секундах (60-86400)"
          },
          {
            "in": "query",
            "name": "heading",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Направление в градусах (1-360)"
          },
          {
            "in": "query",
            "name": "proximity_alert_radius",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Радиус предупреждения о приближении (1-100000)"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters (для каналов)"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendLocation",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendlocation",
          "description": "Official documentation"
        }
      }
    },
    "/setChatPhoto": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Устанавливает фото чата.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "photo",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile"
            },
            "required": true,
            "description": "URL или file_id нового фото чата"
          }
        ],
        "operationId": "setChatPhoto",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setchatphoto",
          "description": "Official documentation"
        }
      }
    },
    "/setChatTitle": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Устанавливает название чата.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "title",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Новое название (1-128 символов)"
          }
        ],
        "operationId": "setChatTitle",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setchattitle",
          "description": "Official documentation"
        }
      }
    },
    "/setGameScore": {
      "post": {
        "tags": [
          "Games"
        ],
        "summary": "Устанавливает счёт пользователя в игре.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message or True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "score",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Новый счёт"
          },
          {
            "in": "query",
            "name": "force",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Перезаписать счёт даже если он меньше"
          },
          {
            "in": "query",
            "name": "disable_edit_message",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Не редактировать сообщение, а отправить новое"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer"
            },
            "required": false,
            "description": "ID чата (для не-inline сообщений)"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID сообщения (для не-inline сообщений)"
          },
          {
            "in": "query",
            "name": "inline_message_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Inline message ID"
          }
        ],
        "operationId": "setGameScore",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setgamescore",
          "description": "Official documentation"
        }
      }
    },
    "/transferGift": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Передаёт уникальный подарок другому пользователю.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "owned_gift_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID принадлежащего подарка"
          },
          {
            "in": "query",
            "name": "new_owner_chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer"
            },
            "required": true,
            "description": "ID чата нового владельца"
          },
          {
            "in": "query",
            "name": "star_count",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Количество Stars для передачи"
          }
        ],
        "operationId": "transferGift",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#transfergift",
          "description": "Official documentation"
        }
      }
    },
    "/banChatMember": {
      "post": {
        "tags": [
          "Admin"
        ],
        "summary": "Банит участника в чате.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "until_date",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Unix timestamp бана (0 = навсегда)"
          },
          {
            "in": "query",
            "name": "revoke_messages",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Удалить сообщения забаненного"
          }
        ],
        "operationId": "banChatMember",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#banchatmember",
          "description": "Official documentation"
        }
      }
    },
    "/deleteMessage": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Удаляет сообщение.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID сообщения"
          }
        ],
        "operationId": "deleteMessage",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deletemessage",
          "description": "Official documentation"
        }
      }
    },
    "/deleteWebhook": {
      "post": {
        "tags": [
          "Updates"
        ],
        "summary": "Удаляет вебхук.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "drop_pending_updates",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Удалить отложенные обновления"
          }
        ],
        "operationId": "deleteWebhook",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deletewebhook",
          "description": "Official documentation"
        }
      }
    },
    "/getChatMember": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Получает информацию об участнике чата.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: ChatMember"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          }
        ],
        "operationId": "getChatMember",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getchatmember",
          "description": "Official documentation"
        }
      }
    },
    "/getMyCommands": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Возвращает текущий список команд бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Array of BotCommand"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "scope",
            "schema": {
              "type": "string",
              "x-telegram-type": "BotCommandScope"
            },
            "required": false,
            "description": "JSON объект BotCommandScope"
          },
          {
            "in": "query",
            "name": "language_code",
            "schema": {
              "type": "string"
            },
            "example": "ru",
            "required": false,
            "description": "Код языка (IETF tag)"
          }
        ],
        "operationId": "getMyCommands",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getmycommands",
          "description": "Official documentation"
        }
      }
    },
    "/getStickerSet": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Возвращает набор стикеров.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: StickerSet"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название набора стикеров"
          }
        ],
        "operationId": "getStickerSet",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getstickerset",
          "description": "Official documentation"
        }
      }
    },
    "/getUniqueGift": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Возвращает информацию об уникальном подарке по его имени (Bot API 10.4).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: UniqueGift"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Уникальное имя подарка"
          }
        ],
        "operationId": "getUniqueGift",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getuniquegift",
          "description": "Official documentation"
        }
      }
    },
    "/sendAnimation": {
      "post": {
        "tags": [
          "Media"
        ],
        "summary": "Отправляет анимацию (GIF).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "animation",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": true,
            "description": "URL анимации или file_id"
          },
          {
            "in": "query",
            "name": "duration",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Длительность в секундах"
          },
          {
            "in": "query",
            "name": "width",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Ширина"
          },
          {
            "in": "query",
            "name": "height",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Высота"
          },
          {
            "in": "query",
            "name": "thumbnail",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": false,
            "description": "URL миниатюры или file_id"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Подпись (0-1024)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "show_caption_above_media",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать подпись над анимацией"
          },
          {
            "in": "query",
            "name": "has_spoiler",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Скрыть контент (спойлер)"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendAnimation",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendanimation",
          "description": "Official documentation"
        }
      }
    },
    "/sendChecklist": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Отправляет чек-лист от имени бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "checklist",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputChecklist"
            },
            "required": true,
            "description": "JSON объект InputChecklist"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "sendChecklist",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendchecklist",
          "description": "Official documentation"
        }
      }
    },
    "/sendLivePhoto": {
      "post": {
        "tags": [
          "Media"
        ],
        "summary": "Отправляет живое фото (фото + видео, Bot API 10.0).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "live_photo",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": true,
            "description": "Видео живого фото (URL/file_id, макс. 10 сек, 10 МБ)"
          },
          {
            "in": "query",
            "name": "photo",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": true,
            "description": "Статичное фото (URL/file_id)"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Подпись (0-1024)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity для подписи"
          },
          {
            "in": "query",
            "name": "show_caption_above_media",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать подпись над медиа"
          },
          {
            "in": "query",
            "name": "has_spoiler",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Скрыть контент (спойлер)"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendLivePhoto",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendlivephoto",
          "description": "Official documentation"
        }
      }
    },
    "/sendPaidMedia": {
      "post": {
        "tags": [
          "Media"
        ],
        "summary": "Отправляет платное медиа (Bot API 8.0+).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "star_count",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Количество Telegram Stars (1-2500)"
          },
          {
            "in": "query",
            "name": "media",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of InputPaidMedia"
            },
            "required": true,
            "description": "JSON массив InputPaidMedia"
          },
          {
            "in": "query",
            "name": "payload",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Payload для оплаты"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Подпись (0-1024)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "show_caption_above_media",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать подпись над медиа"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendPaidMedia",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendpaidmedia",
          "description": "Official documentation"
        }
      }
    },
    "/sendVideoNote": {
      "post": {
        "tags": [
          "Media"
        ],
        "summary": "Отправляет видеозаметку (кружочек).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "video_note",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": true,
            "description": "URL видеозаметки или file_id"
          },
          {
            "in": "query",
            "name": "duration",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Длительность в секундах"
          },
          {
            "in": "query",
            "name": "length",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Ширина и высота (диаметр кружочка)"
          },
          {
            "in": "query",
            "name": "thumbnail",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": false,
            "description": "URL миниатюры или file_id"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendVideoNote",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendvideonote",
          "description": "Official documentation"
        }
      }
    },
    "/setMyCommands": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Устанавливает список команд бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "commands",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of BotCommand"
            },
            "required": true,
            "description": "JSON массив BotCommand [{\"command\":\"start\",\"description\":\"Begin\"}]"
          },
          {
            "in": "query",
            "name": "scope",
            "schema": {
              "type": "string",
              "x-telegram-type": "BotCommandScope"
            },
            "required": false,
            "description": "JSON объект BotCommandScope"
          },
          {
            "in": "query",
            "name": "language_code",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Код языка"
          }
        ],
        "operationId": "setMyCommands",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setmycommands",
          "description": "Official documentation"
        }
      }
    },
    "/setMySettings": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Изменяет настройки бота: inline-режим, приватность, группы, темы, режим callback query (Bot API 10.5).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "supports_inline_queries",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Включить (true) или выключить (false) inline-режим"
          },
          {
            "in": "query",
            "name": "inline_query_placeholder",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Подсказка в поле ввода inline-режима (пустая строка = по умолчанию)"
          },
          {
            "in": "query",
            "name": "needs_inline_query_location",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Запрашивать геопозицию пользователя при каждом inline-запросе"
          },
          {
            "in": "query",
            "name": "inline_feedback_share_denominator",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Доля получаемых chosen_inline_result: 1 из N (1, 10, 100, 1000; 0 = не получать)"
          },
          {
            "in": "query",
            "name": "can_join_groups",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить добавлять бота в группы"
          },
          {
            "in": "query",
            "name": "can_read_all_group_messages",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "true = выключить режим приватности (видеть все сообщения групп)"
          },
          {
            "in": "query",
            "name": "can_connect_to_business",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить подключать бота к бизнес-аккаунтам"
          },
          {
            "in": "query",
            "name": "can_manage_bots",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить боту создавать управляемых ботов"
          },
          {
            "in": "query",
            "name": "supports_guest_queries",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить гостевые запросы из чатов, где бота нет"
          },
          {
            "in": "query",
            "name": "supports_join_request_queries",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить назначать бота для обработки заявок на вступление"
          },
          {
            "in": "query",
            "name": "has_topics_enabled",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Включить темы (форум) в личных чатах с ботом"
          },
          {
            "in": "query",
            "name": "allows_users_to_create_topics",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить пользователям создавать и удалять темы в личном чате"
          },
          {
            "in": "query",
            "name": "has_topic_sidebar",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показывать темы личного чата в боковой панели (Bot API 10.5)"
          },
          {
            "in": "query",
            "name": "can_communicate_with_bots",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить общение с другими ботами"
          },
          {
            "in": "query",
            "name": "callback_query_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Режим callback query: default, auto или inline (inline_message_id вместо message)"
          }
        ],
        "operationId": "setMySettings",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setmysettings",
          "description": "Official documentation"
        }
      }
    },
    "/deleteMessages": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Удаляет несколько сообщений.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_ids",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of Integer"
            },
            "required": true,
            "description": "JSON массив ID сообщений [1,2,3]"
          }
        ],
        "operationId": "deleteMessages",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deletemessages",
          "description": "Official documentation"
        }
      }
    },
    "/editForumTopic": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Редактирует тему в форуме.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новое название темы (1-128 символов)"
          },
          {
            "in": "query",
            "name": "icon_custom_emoji_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID кастомного emoji для иконки"
          }
        ],
        "operationId": "editForumTopic",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editforumtopic",
          "description": "Official documentation"
        }
      }
    },
    "/forwardMessage": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Пересылает сообщение.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID целевого чата"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "from_chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID исходного чата"
          },
          {
            "in": "query",
            "name": "video_start_timestamp",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Начальная метка времени видео (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пересылаемого сообщения"
          }
        ],
        "operationId": "forwardMessage",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#forwardmessage",
          "description": "Official documentation"
        }
      }
    },
    "/getWebhookInfo": {
      "post": {
        "tags": [
          "Updates"
        ],
        "summary": "Возвращает информацию о вебхуке.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: WebhookInfo"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "operationId": "getWebhookInfo",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getwebhookinfo",
          "description": "Official documentation"
        }
      }
    },
    "/pinChatMessage": {
      "post": {
        "tags": [
          "Admin"
        ],
        "summary": "Закрепляет сообщение в чате.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID сообщения"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          }
        ],
        "operationId": "pinChatMessage",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#pinchatmessage",
          "description": "Official documentation"
        }
      }
    },
    "/sendChatAction": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Отправляет действие «печатает...» и т.д.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "action",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "typing, upload_photo, record_video, upload_video, record_voice, upload_voice, upload_document, choose_sticker, find_location, record_video_note, upload_video_note"
          }
        ],
        "operationId": "sendChatAction",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendchataction",
          "description": "Official documentation"
        }
      }
    },
    "/sendMediaGroup": {
      "post": {
        "tags": [
          "Media"
        ],
        "summary": "Отправляет группу медиа (альбом).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Array of Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "media",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of InputMediaAudio, InputMediaDocument, InputMediaLivePhoto, InputMediaPhoto and InputMediaVideo"
            },
            "required": true,
            "description": "JSON массив InputMedia (2-10 элементов)"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          }
        ],
        "operationId": "sendMediaGroup",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendmediagroup",
          "description": "Official documentation"
        }
      }
    },
    "/addStickerToSet": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Добавляет стикер в набор.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название набора стикеров"
          },
          {
            "in": "query",
            "name": "sticker",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputSticker"
            },
            "required": true,
            "description": "JSON объект InputSticker"
          }
        ],
        "operationId": "addStickerToSet",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#addstickertoset",
          "description": "Official documentation"
        }
      }
    },
    "/closeForumTopic": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Закрывает тему в форуме.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID темы форума"
          }
        ],
        "operationId": "closeForumTopic",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#closeforumtopic",
          "description": "Official documentation"
        }
      }
    },
    "/deleteChatPhoto": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Удаляет фото чата.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          }
        ],
        "operationId": "deleteChatPhoto",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deletechatphoto",
          "description": "Official documentation"
        }
      }
    },
    "/editMessageText": {
      "post": {
        "tags": [
          "Edit"
        ],
        "summary": "Редактирует текст сообщения.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message or True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID сообщения"
          },
          {
            "in": "query",
            "name": "inline_message_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Inline message ID"
          },
          {
            "in": "query",
            "name": "text",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новый текст (обязателен, если не указан rich_message)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "link_preview_options",
            "schema": {
              "type": "string",
              "x-telegram-type": "LinkPreviewOptions"
            },
            "required": false,
            "description": "JSON объект LinkPreviewOptions"
          },
          {
            "in": "query",
            "name": "rich_message",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputRichMessage"
            },
            "required": false,
            "description": "JSON объект InputRichMessage — обязателен, если не указан text (Bot API 10.1)"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "editMessageText",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editmessagetext",
          "description": "Official documentation"
        }
      }
    },
    "/forwardMessages": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Пересылает несколько сообщений.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Array of MessageId"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID целевого чата"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "from_chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID исходного чата"
          },
          {
            "in": "query",
            "name": "message_ids",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of Integer"
            },
            "required": true,
            "description": "JSON массив ID сообщений [1,2,3]"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          }
        ],
        "operationId": "forwardMessages",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#forwardmessages",
          "description": "Official documentation"
        }
      }
    },
    "/sendRichMessage": {
      "post": {
        "tags": [
          "Rich"
        ],
        "summary": "Отправляет rich-сообщение со структурированным форматированием (Bot API 10.1).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "direct_messages_topic_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы прямых сообщений (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "ephemeral_message_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "EphemeralMessageParameters"
            },
            "required": false,
            "description": "JSON объект EphemeralMessageParameters — эфемерное сообщение, видимое одному пользователю (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "rich_message",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputRichMessage"
            },
            "required": true,
            "description": "JSON объект InputRichMessage — содержимое rich-сообщения"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию (0.1 Stars/сообщ.)"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "suggested_post_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "SuggestedPostParameters"
            },
            "required": false,
            "description": "JSON объект SuggestedPostParameters (для каналов)"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendRichMessage",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendrichmessage",
          "description": "Official documentation"
        }
      }
    },
    "/unbanChatMember": {
      "post": {
        "tags": [
          "Admin"
        ],
        "summary": "Разбанивает участника в чате.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "only_if_banned",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разбанить только если забанен"
          }
        ],
        "operationId": "unbanChatMember",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#unbanchatmember",
          "description": "Official documentation"
        }
      }
    },
    "/answerGuestQuery": {
      "post": {
        "tags": [
          "Callbacks"
        ],
        "summary": "Отвечает на guest query — режим гостя (Bot API 10.0).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: SentGuestMessage"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "guest_query_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID guest query"
          },
          {
            "in": "query",
            "name": "result",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineQueryResult"
            },
            "required": true,
            "description": "JSON объект InlineQueryResult — сообщение для отправки"
          }
        ],
        "operationId": "answerGuestQuery",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#answerguestquery",
          "description": "Official documentation"
        }
      }
    },
    "/createForumTopic": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Создаёт тему в форуме.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: ForumTopic"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название темы (1-128 символов)"
          },
          {
            "in": "query",
            "name": "icon_color",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Цвет иконки (RGB, например 7322096)"
          },
          {
            "in": "query",
            "name": "icon_custom_emoji_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID кастомного emoji для иконки"
          }
        ],
        "operationId": "createForumTopic",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#createforumtopic",
          "description": "Official documentation"
        }
      }
    },
    "/deleteForumTopic": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Удаляет тему в форуме.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID темы форума"
          }
        ],
        "operationId": "deleteForumTopic",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deleteforumtopic",
          "description": "Official documentation"
        }
      }
    },
    "/deleteMyCommands": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Удаляет команды бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "scope",
            "schema": {
              "type": "string",
              "x-telegram-type": "BotCommandScope"
            },
            "required": false,
            "description": "JSON объект BotCommandScope"
          },
          {
            "in": "query",
            "name": "language_code",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Код языка"
          }
        ],
        "operationId": "deleteMyCommands",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deletemycommands",
          "description": "Official documentation"
        }
      }
    },
    "/deleteStickerSet": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Удаляет набор стикеров.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название набора стикеров"
          }
        ],
        "operationId": "deleteStickerSet",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deletestickerset",
          "description": "Official documentation"
        }
      }
    },
    "/editMessageMedia": {
      "post": {
        "tags": [
          "Edit"
        ],
        "summary": "Редактирует медиа в сообщении.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message or True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID сообщения"
          },
          {
            "in": "query",
            "name": "inline_message_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Inline message ID"
          },
          {
            "in": "query",
            "name": "media",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputMedia"
            },
            "required": true,
            "description": "JSON объект InputMedia"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "editMessageMedia",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editmessagemedia",
          "description": "Official documentation"
        }
      }
    },
    "/getMyDescription": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Возвращает описание бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: BotDescription"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "language_code",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Код языка (IETF tag)"
          }
        ],
        "operationId": "getMyDescription",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getmydescription",
          "description": "Official documentation"
        }
      }
    },
    "/getMyStarBalance": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Возвращает баланс Telegram Stars бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: StarAmount"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "operationId": "getMyStarBalance",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getmystarbalance",
          "description": "Official documentation"
        }
      }
    },
    "/reopenForumTopic": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Переоткрывает тему в форуме.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID темы форума"
          }
        ],
        "operationId": "reopenForumTopic",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#reopenforumtopic",
          "description": "Official documentation"
        }
      }
    },
    "/sendMessageDraft": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Отправляет черновик сообщения — временный предпросмотр (Bot API 9.5+).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID приватного чата"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы (для форумов)"
          },
          {
            "in": "query",
            "name": "draft_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Уникальный ID черновика (ненулевой)"
          },
          {
            "in": "query",
            "name": "text",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Текст черновика (0-4096, пустая строка = «Думает...»)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "can_stop",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать кнопку остановки генерации (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "keep_on_stop",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Сохранить черновик при нажатии кнопки остановки (Bot API 10.3)"
          }
        ],
        "operationId": "sendMessageDraft",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendmessagedraft",
          "description": "Official documentation"
        }
      }
    },
    "/sendSharedWidget": {
      "post": {
        "tags": [
          "Widgets"
        ],
        "summary": "Отправляет ещё раз общий виджет, созданный ботом (Bot API 10.4).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы форума"
          },
          {
            "in": "query",
            "name": "widget_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID общего виджета (widget.id из отправленного сообщения)"
          },
          {
            "in": "query",
            "name": "chat_data",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Состояние виджета в этом чате (chat_data), 0-1024 байт"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Подпись (0-1024)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity для подписи"
          },
          {
            "in": "query",
            "name": "show_caption_above_media",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать подпись над виджетом"
          },
          {
            "in": "query",
            "name": "disable_notification",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Отправить без звука"
          },
          {
            "in": "query",
            "name": "protect_content",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Защитить контент"
          },
          {
            "in": "query",
            "name": "allow_paid_broadcast",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить платную трансляцию"
          },
          {
            "in": "query",
            "name": "message_effect_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID эффекта сообщения"
          },
          {
            "in": "query",
            "name": "reply_parameters",
            "schema": {
              "type": "string",
              "x-telegram-type": "ReplyParameters"
            },
            "required": false,
            "description": "JSON объект ReplyParameters"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup or ReplyKeyboardMarkup or ReplyKeyboardRemove or ForceReply"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup / ReplyKeyboardMarkup / ReplyKeyboardRemove / ForceReply"
          }
        ],
        "operationId": "sendSharedWidget",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendsharedwidget",
          "description": "Official documentation"
        }
      }
    },
    "/setChatMemberTag": {
      "post": {
        "tags": [
          "Admin"
        ],
        "summary": "Устанавливает тег участника чата (Bot API 9.5).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "tag",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новый тег участника (0-16 символов, без emoji; пустая строка = удалить)"
          }
        ],
        "operationId": "setChatMemberTag",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setchatmembertag",
          "description": "Official documentation"
        }
      }
    },
    "/setMyDescription": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Устанавливает описание бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "description",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новое описание (пустая строка = удалить)"
          },
          {
            "in": "query",
            "name": "language_code",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Код языка (IETF tag)"
          }
        ],
        "operationId": "setMyDescription",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setmydescription",
          "description": "Official documentation"
        }
      }
    },
    "/unpinChatMessage": {
      "post": {
        "tags": [
          "Admin"
        ],
        "summary": "Открепляет сообщение в чате.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID сообщения (если не указано — открепить последнее)"
          }
        ],
        "operationId": "unpinChatMessage",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#unpinchatmessage",
          "description": "Official documentation"
        }
      }
    },
    "/answerInlineQuery": {
      "post": {
        "tags": [
          "Callbacks"
        ],
        "summary": "Отвечает на inline query.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "inline_query_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID inline query"
          },
          {
            "in": "query",
            "name": "results",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of InlineQueryResult"
            },
            "required": true,
            "description": "JSON массив InlineQueryResult"
          },
          {
            "in": "query",
            "name": "cache_time",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Время кеширования в секундах"
          },
          {
            "in": "query",
            "name": "is_personal",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Персональные результаты"
          },
          {
            "in": "query",
            "name": "next_offset",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Offset следующей страницы"
          },
          {
            "in": "query",
            "name": "button",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineQueryResultsButton"
            },
            "required": false,
            "description": "JSON объект InlineQueryResultsButton"
          }
        ],
        "operationId": "answerInlineQuery",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#answerinlinequery",
          "description": "Official documentation"
        }
      }
    },
    "/answerWebAppQuery": {
      "post": {
        "tags": [
          "Callbacks"
        ],
        "summary": "Отправляет результат взаимодействия с Web App.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: SentWebAppMessage"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "web_app_query_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID Web App query"
          },
          {
            "in": "query",
            "name": "result",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineQueryResult"
            },
            "required": true,
            "description": "JSON объект InlineQueryResult"
          }
        ],
        "operationId": "answerWebAppQuery",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#answerwebappquery",
          "description": "Official documentation"
        }
      }
    },
    "/answerWidgetQuery": {
      "post": {
        "tags": [
          "Widgets"
        ],
        "summary": "Отвечает на запрос от виджета (Bot API 10.4).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "widget_query_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID запроса от виджета (widget_query.id или shared_widget_query.id)"
          },
          {
            "in": "query",
            "name": "data",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Данные для виджета, 0-1024 байт — придут в result промиса request()"
          }
        ],
        "operationId": "answerWidgetQuery",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#answerwidgetquery",
          "description": "Official documentation"
        }
      }
    },
    "/banChatSenderChat": {
      "post": {
        "tags": [
          "Admin"
        ],
        "summary": "Банит канал в группе/супергруппе.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "sender_chat_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID канала-отправителя"
          }
        ],
        "operationId": "banChatSenderChat",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#banchatsenderchat",
          "description": "Official documentation"
        }
      }
    },
    "/createInvoiceLink": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Создаёт ссылку для оплаты.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: String"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "title",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название товара"
          },
          {
            "in": "query",
            "name": "description",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Описание товара"
          },
          {
            "in": "query",
            "name": "payload",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Полезная нагрузка"
          },
          {
            "in": "query",
            "name": "provider_token",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Токен платёжного провайдера"
          },
          {
            "in": "query",
            "name": "currency",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Валюта"
          },
          {
            "in": "query",
            "name": "prices",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of LabeledPrice"
            },
            "required": true,
            "description": "JSON массив LabeledPrice"
          },
          {
            "in": "query",
            "name": "subscription_period",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Период подписки в секундах"
          },
          {
            "in": "query",
            "name": "max_tip_amount",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Макс. сумма чаевых"
          },
          {
            "in": "query",
            "name": "suggested_tip_amounts",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of Integer"
            },
            "required": false,
            "description": "JSON массив предлагаемых чаевых"
          },
          {
            "in": "query",
            "name": "provider_data",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "JSON данные для провайдера"
          },
          {
            "in": "query",
            "name": "photo_url",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "URL фото товара"
          },
          {
            "in": "query",
            "name": "photo_size",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Размер фото"
          },
          {
            "in": "query",
            "name": "photo_width",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Ширина фото"
          },
          {
            "in": "query",
            "name": "photo_height",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Высота фото"
          },
          {
            "in": "query",
            "name": "need_name",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Запросить имя"
          },
          {
            "in": "query",
            "name": "need_phone_number",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Запросить телефон"
          },
          {
            "in": "query",
            "name": "need_email",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Запросить email"
          },
          {
            "in": "query",
            "name": "need_shipping_address",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Запросить адрес доставки"
          },
          {
            "in": "query",
            "name": "send_phone_number_to_provider",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Отправить телефон провайдеру"
          },
          {
            "in": "query",
            "name": "send_email_to_provider",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Отправить email провайдеру"
          },
          {
            "in": "query",
            "name": "is_flexible",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Гибкая цена"
          }
        ],
        "operationId": "createInvoiceLink",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#createinvoicelink",
          "description": "Official documentation"
        }
      }
    },
    "/getAvailableGifts": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Возвращает список подарков, которые бот может отправить.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Gifts"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "operationId": "getAvailableGifts",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getavailablegifts",
          "description": "Official documentation"
        }
      }
    },
    "/getChatMenuButton": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Возвращает кнопку меню бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: MenuButton"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID чата (для конкретного чата)"
          }
        ],
        "operationId": "getChatMenuButton",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getchatmenubutton",
          "description": "Official documentation"
        }
      }
    },
    "/getGameHighScores": {
      "post": {
        "tags": [
          "Games"
        ],
        "summary": "Возвращает таблицу рекордов игры.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Array of GameHighScore"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer"
            },
            "required": false,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID сообщения"
          },
          {
            "in": "query",
            "name": "inline_message_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Inline message ID"
          }
        ],
        "operationId": "getGameHighScores",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getgamehighscores",
          "description": "Official documentation"
        }
      }
    },
    "/getUserChatBoosts": {
      "post": {
        "tags": [
          "Other"
        ],
        "summary": "Возвращает бусты пользователя в чате.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: UserChatBoosts"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          }
        ],
        "operationId": "getUserChatBoosts",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getuserchatboosts",
          "description": "Official documentation"
        }
      }
    },
    "/promoteChatMember": {
      "post": {
        "tags": [
          "Admin"
        ],
        "summary": "Повышает участника до администратора.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "is_anonymous",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Скрытый администратор"
          },
          {
            "in": "query",
            "name": "can_manage_chat",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может управлять чатом"
          },
          {
            "in": "query",
            "name": "can_delete_messages",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может удалять сообщения"
          },
          {
            "in": "query",
            "name": "can_manage_video_chats",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может управлять видеочатами"
          },
          {
            "in": "query",
            "name": "can_restrict_members",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может ограничивать участников"
          },
          {
            "in": "query",
            "name": "can_promote_members",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может повышать участников"
          },
          {
            "in": "query",
            "name": "can_change_info",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может изменять инфо чата"
          },
          {
            "in": "query",
            "name": "can_invite_users",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может приглашать пользователей"
          },
          {
            "in": "query",
            "name": "can_post_stories",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может публиковать сторис"
          },
          {
            "in": "query",
            "name": "can_edit_stories",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может редактировать сторис"
          },
          {
            "in": "query",
            "name": "can_delete_stories",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может удалять сторис"
          },
          {
            "in": "query",
            "name": "can_post_messages",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может публиковать сообщения (каналы)"
          },
          {
            "in": "query",
            "name": "can_edit_messages",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может редактировать сообщения (каналы)"
          },
          {
            "in": "query",
            "name": "can_pin_messages",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может закреплять сообщения"
          },
          {
            "in": "query",
            "name": "can_manage_topics",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может управлять темами"
          },
          {
            "in": "query",
            "name": "can_manage_direct_messages",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может управлять прямыми сообщениями (Bot API 10.0)"
          },
          {
            "in": "query",
            "name": "can_manage_tags",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может управлять тегами (Bot API 9.5)"
          },
          {
            "in": "query",
            "name": "can_send_welcome_messages",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Может управлять приветственными сообщениями (Bot API 10.3)"
          }
        ],
        "operationId": "promoteChatMember",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#promotechatmember",
          "description": "Official documentation"
        }
      }
    },
    "/refundStarPayment": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Возвращает платеж в Telegram Stars.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "telegram_payment_charge_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID платежа в Telegram"
          }
        ],
        "operationId": "refundStarPayment",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#refundstarpayment",
          "description": "Official documentation"
        }
      }
    },
    "/setChatMenuButton": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Устанавливает кнопку меню бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "menu_button",
            "schema": {
              "type": "string",
              "x-telegram-type": "MenuButton"
            },
            "required": false,
            "description": "JSON объект MenuButton"
          }
        ],
        "operationId": "setChatMenuButton",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setchatmenubutton",
          "description": "Official documentation"
        }
      }
    },
    "/setChatStickerSet": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Устанавливает набор стикеров для супергруппы.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "sticker_set_name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название набора стикеров"
          }
        ],
        "operationId": "setChatStickerSet",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setchatstickerset",
          "description": "Official documentation"
        }
      }
    },
    "/setMyProfilePhoto": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Устанавливает фото профиля бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "photo",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputProfilePhoto"
            },
            "required": true,
            "description": "URL или file_id фото профиля"
          }
        ],
        "operationId": "setMyProfilePhoto",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setmyprofilephoto",
          "description": "Official documentation"
        }
      }
    },
    "/uploadStickerFile": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Загружает файл стикера.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: File"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "sticker",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile"
            },
            "required": true,
            "description": "Файл стикера (InputFile или file_id)"
          },
          {
            "in": "query",
            "name": "sticker_format",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Формат стикера: static, animated, video"
          }
        ],
        "operationId": "uploadStickerFile",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#uploadstickerfile",
          "description": "Official documentation"
        }
      }
    },
    "/convertGiftToStars": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Конвертирует обычный подарок в Telegram Stars.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "owned_gift_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID принадлежащего подарка"
          }
        ],
        "operationId": "convertGiftToStars",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#convertgifttostars",
          "description": "Official documentation"
        }
      }
    },
    "/editChatInviteLink": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Редактирует ссылку-приглашение.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: ChatInviteLink"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "invite_link",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Ссылка-приглашение для редактирования"
          },
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Название ссылки"
          },
          {
            "in": "query",
            "name": "expire_date",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Unix timestamp окончания"
          },
          {
            "in": "query",
            "name": "member_limit",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Макс. пользователей (0 = безлимит)"
          },
          {
            "in": "query",
            "name": "creates_join_request",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Требовать одобрение заявки"
          }
        ],
        "operationId": "editChatInviteLink",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editchatinvitelink",
          "description": "Official documentation"
        }
      }
    },
    "/editMessageCaption": {
      "post": {
        "tags": [
          "Edit"
        ],
        "summary": "Редактирует подпись к медиа.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message or True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID сообщения"
          },
          {
            "in": "query",
            "name": "inline_message_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Inline message ID"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новая подпись"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "show_caption_above_media",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать подпись над медиа"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "editMessageCaption",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editmessagecaption",
          "description": "Official documentation"
        }
      }
    },
    "/getChatMemberCount": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Возвращает количество участников в чате.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Integer"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          }
        ],
        "operationId": "getChatMemberCount",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getchatmembercount",
          "description": "Official documentation"
        }
      }
    },
    "/getManagedBotToken": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Получает токен управляемого бота (Bot API 9.6).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: String"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID управляемого бота"
          }
        ],
        "operationId": "getManagedBotToken",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getmanagedbottoken",
          "description": "Official documentation"
        }
      }
    },
    "/restrictChatMember": {
      "post": {
        "tags": [
          "Admin"
        ],
        "summary": "Ограничивает участника в чате.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "permissions",
            "schema": {
              "type": "string",
              "x-telegram-type": "ChatPermissions"
            },
            "required": true,
            "description": "JSON объект ChatPermissions"
          },
          {
            "in": "query",
            "name": "use_independent_chat_permissions",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Использовать независимые права"
          },
          {
            "in": "query",
            "name": "until_date",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Unix timestamp окончания ограничений"
          }
        ],
        "operationId": "restrictChatMember",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#restrictchatmember",
          "description": "Official documentation"
        }
      }
    },
    "/setChatDescription": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Устанавливает описание чата.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "description",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новое описание (пустая строка = удалить)"
          }
        ],
        "operationId": "setChatDescription",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setchatdescription",
          "description": "Official documentation"
        }
      }
    },
    "/setChatPermissions": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Устанавливает права участников чата.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "permissions",
            "schema": {
              "type": "string",
              "x-telegram-type": "ChatPermissions"
            },
            "required": true,
            "description": "JSON объект ChatPermissions"
          },
          {
            "in": "query",
            "name": "use_independent_chat_permissions",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Использовать независимые права"
          }
        ],
        "operationId": "setChatPermissions",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setchatpermissions",
          "description": "Official documentation"
        }
      }
    },
    "/setMessageReaction": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Устанавливает реакцию на сообщение.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID сообщения"
          },
          {
            "in": "query",
            "name": "reaction",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of ReactionType"
            },
            "required": false,
            "description": "JSON массив ReactionType"
          },
          {
            "in": "query",
            "name": "is_big",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать большую реакцию"
          }
        ],
        "operationId": "setMessageReaction",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setmessagereaction",
          "description": "Official documentation"
        }
      }
    },
    "/setStickerKeywords": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Изменяет ключевые слова стикера.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "sticker",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "File ID стикера"
          },
          {
            "in": "query",
            "name": "keywords",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of String"
            },
            "required": false,
            "description": "JSON массив ключевых слов"
          }
        ],
        "operationId": "setStickerKeywords",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setstickerkeywords",
          "description": "Official documentation"
        }
      }
    },
    "/setStickerSetTitle": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Устанавливает название набора стикеров.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название набора стикеров"
          },
          {
            "in": "query",
            "name": "title",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Новое название (1-64 символа)"
          }
        ],
        "operationId": "setStickerSetTitle",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setstickersettitle",
          "description": "Official documentation"
        }
      }
    },
    "/setUserEmojiStatus": {
      "post": {
        "tags": [
          "Other"
        ],
        "summary": "Устанавливает emoji-статус пользователя.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "emoji_status_custom_emoji_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID кастомного emoji (пустая строка = удалить)"
          },
          {
            "in": "query",
            "name": "emoji_status_expiration_date",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Unix timestamp окончания статуса"
          }
        ],
        "operationId": "setUserEmojiStatus",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setuseremojistatus",
          "description": "Official documentation"
        }
      }
    },
    "/answerCallbackQuery": {
      "post": {
        "tags": [
          "Callbacks"
        ],
        "summary": "Отвечает на callback query.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "callback_query_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID callback query"
          },
          {
            "in": "query",
            "name": "text",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Текст уведомления (0-200)"
          },
          {
            "in": "query",
            "name": "show_alert",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать alert вместо toast"
          },
          {
            "in": "query",
            "name": "url",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "URL для открытия (Game URL или t.me link)"
          },
          {
            "in": "query",
            "name": "cache_time",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Время кеширования в секундах"
          }
        ],
        "operationId": "answerCallbackQuery",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#answercallbackquery",
          "description": "Official documentation"
        }
      }
    },
    "/answerShippingQuery": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Отвечает на shipping query.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "shipping_query_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID shipping query"
          },
          {
            "in": "query",
            "name": "ok",
            "schema": {
              "type": "boolean"
            },
            "required": true,
            "description": "true если доставка доступна"
          },
          {
            "in": "query",
            "name": "shipping_options",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of ShippingOption"
            },
            "required": false,
            "description": "JSON массив ShippingOption (если ok=true)"
          },
          {
            "in": "query",
            "name": "error_message",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Сообщение об ошибке (если ok=false)"
          }
        ],
        "operationId": "answerShippingQuery",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#answershippingquery",
          "description": "Official documentation"
        }
      }
    },
    "/createNewStickerSet": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Создаёт новый набор стикеров.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название набора (латиница, оканчивается на _by_<botname>)"
          },
          {
            "in": "query",
            "name": "title",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Заголовок набора (1-64 символа)"
          },
          {
            "in": "query",
            "name": "stickers",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of InputSticker"
            },
            "required": true,
            "description": "JSON массив InputSticker"
          },
          {
            "in": "query",
            "name": "sticker_type",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Тип стикеров: regular, mask, custom_emoji"
          },
          {
            "in": "query",
            "name": "needs_repainting",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Нужна перерисовка (для premium)"
          }
        ],
        "operationId": "createNewStickerSet",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#createnewstickerset",
          "description": "Official documentation"
        }
      }
    },
    "/getStarTransactions": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Возвращает транзакции Telegram Stars бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: StarTransactions"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "offset",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Смещение для пагинации"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Количество транзакций (1-100)"
          }
        ],
        "operationId": "getStarTransactions",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getstartransactions",
          "description": "Official documentation"
        }
      }
    },
    "/readBusinessMessage": {
      "post": {
        "tags": [
          "Business"
        ],
        "summary": "Отмечает входящее сообщение как прочитанное от имени бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID сообщения"
          }
        ],
        "operationId": "readBusinessMessage",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#readbusinessmessage",
          "description": "Official documentation"
        }
      }
    },
    "/replaceStickerInSet": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Заменяет стикер в наборе.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название набора стикеров"
          },
          {
            "in": "query",
            "name": "old_sticker",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "File ID стикера для замены"
          },
          {
            "in": "query",
            "name": "sticker",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputSticker"
            },
            "required": true,
            "description": "JSON объект InputSticker"
          }
        ],
        "operationId": "replaceStickerInSet",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#replacestickerinset",
          "description": "Official documentation"
        }
      }
    },
    "/setStickerEmojiList": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Изменяет список emoji стикера.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "sticker",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "File ID стикера"
          },
          {
            "in": "query",
            "name": "emoji_list",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of String"
            },
            "required": true,
            "description": "JSON массив emoji"
          }
        ],
        "operationId": "setStickerEmojiList",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setstickeremojilist",
          "description": "Official documentation"
        }
      }
    },
    "/unbanChatSenderChat": {
      "post": {
        "tags": [
          "Admin"
        ],
        "summary": "Разбанивает канал в группе/супергруппе.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "sender_chat_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID канала-отправителя"
          }
        ],
        "operationId": "unbanChatSenderChat",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#unbanchatsenderchat",
          "description": "Official documentation"
        }
      }
    },
    "/approveSuggestedPost": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Одобряет предложенный пост в прямых сообщениях.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID сообщения с предложенным постом"
          },
          {
            "in": "query",
            "name": "send_date",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Unix timestamp публикации (не позже чем через 30 дней; не указывайте, если дата уже задана)"
          }
        ],
        "operationId": "approveSuggestedPost",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#approvesuggestedpost",
          "description": "Official documentation"
        }
      }
    },
    "/createChatInviteLink": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Создаёт ссылку-приглашение.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: ChatInviteLink"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Название ссылки"
          },
          {
            "in": "query",
            "name": "expire_date",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Unix timestamp окончания"
          },
          {
            "in": "query",
            "name": "member_limit",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Макс. пользователей (0 = безлимит)"
          },
          {
            "in": "query",
            "name": "creates_join_request",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Требовать одобрение заявки на вступление"
          }
        ],
        "operationId": "createChatInviteLink",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#createchatinvitelink",
          "description": "Official documentation"
        }
      }
    },
    "/declineSuggestedPost": {
      "post": {
        "tags": [
          "Messages"
        ],
        "summary": "Отклоняет предложенный пост в прямых сообщениях.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID сообщения с предложенным постом"
          },
          {
            "in": "query",
            "name": "comment",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Комментарий для автора предложенного поста (0-128 символов)"
          }
        ],
        "operationId": "declineSuggestedPost",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#declinesuggestedpost",
          "description": "Official documentation"
        }
      }
    },
    "/deleteChatStickerSet": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Удаляет набор стикеров из супергруппы.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          }
        ],
        "operationId": "deleteChatStickerSet",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deletechatstickerset",
          "description": "Official documentation"
        }
      }
    },
    "/deleteStickerFromSet": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Удаляет стикер из набора.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "sticker",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "File ID стикера"
          }
        ],
        "operationId": "deleteStickerFromSet",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deletestickerfromset",
          "description": "Official documentation"
        }
      }
    },
    "/editMessageChecklist": {
      "post": {
        "tags": [
          "Edit"
        ],
        "summary": "Редактирует чек-лист.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID сообщения"
          },
          {
            "in": "query",
            "name": "checklist",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputChecklist"
            },
            "required": true,
            "description": "JSON объект InputChecklist"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "editMessageChecklist",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editmessagechecklist",
          "description": "Official documentation"
        }
      }
    },
    "/editSharedWidgetData": {
      "post": {
        "tags": [
          "Widgets"
        ],
        "summary": "Изменяет общее состояние shared-виджета (Bot API 10.4).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "widget_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID общего виджета (widget.id из отправленного сообщения)"
          },
          {
            "in": "query",
            "name": "public_data",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Новое общее состояние, 0-1024 байт (пустая строка = удалить)"
          },
          {
            "in": "query",
            "name": "cache_time",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Период обновления у клиентов в секундах, 5-3600 (по умолчанию 30)"
          }
        ],
        "operationId": "editSharedWidgetData",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editsharedwidgetdata",
          "description": "Official documentation"
        }
      }
    },
    "/exportChatInviteLink": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Экспортирует основную ссылку-приглашение.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: String"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          }
        ],
        "operationId": "exportChatInviteLink",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#exportchatinvitelink",
          "description": "Official documentation"
        }
      }
    },
    "/getUserProfileAudios": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Возвращает аудио профиля пользователя (Bot API 9.4).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: UserProfileAudios"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "offset",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Смещение для пагинации"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Количество аудио (1-100, по умолчанию 100)"
          }
        ],
        "operationId": "getUserProfileAudios",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getuserprofileaudios",
          "description": "Official documentation"
        }
      }
    },
    "/getUserProfilePhotos": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Возвращает фотографии профиля пользователя.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: UserProfilePhotos"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "offset",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Смещение для пагинации"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Количество фото (1-100, по умолчанию 100)"
          }
        ],
        "operationId": "getUserProfilePhotos",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getuserprofilephotos",
          "description": "Official documentation"
        }
      }
    },
    "/removeMyProfilePhoto": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Удаляет фото профиля бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "operationId": "removeMyProfilePhoto",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#removemyprofilephoto",
          "description": "Official documentation"
        }
      }
    },
    "/revokeChatInviteLink": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Отзывает ссылку-приглашение.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: ChatInviteLink"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "invite_link",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Ссылка-приглашение для отзыва"
          }
        ],
        "operationId": "revokeChatInviteLink",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#revokechatinvitelink",
          "description": "Official documentation"
        }
      }
    },
    "/sendRichMessageDraft": {
      "post": {
        "tags": [
          "Rich"
        ],
        "summary": "Стримит частичное rich-сообщение — предпросмотр на 30 секунд (Bot API 10.1).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID приватного чата"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID темы (для форумов)"
          },
          {
            "in": "query",
            "name": "draft_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Уникальный ID черновика (ненулевой)"
          },
          {
            "in": "query",
            "name": "rich_message",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputRichMessage"
            },
            "required": true,
            "description": "JSON объект InputRichMessage — частичное сообщение для стриминга"
          },
          {
            "in": "query",
            "name": "can_stop",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать кнопку остановки генерации (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "keep_on_stop",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Сохранить черновик при нажатии кнопки остановки (Bot API 10.3)"
          }
        ],
        "operationId": "sendRichMessageDraft",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendrichmessagedraft",
          "description": "Official documentation"
        }
      }
    },
    "/unpinAllChatMessages": {
      "post": {
        "tags": [
          "Admin"
        ],
        "summary": "Открепляет все сообщения в чате.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          }
        ],
        "operationId": "unpinAllChatMessages",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#unpinallchatmessages",
          "description": "Official documentation"
        }
      }
    },
    "/deleteMessageReaction": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Удаляет реакцию с сообщения (Bot API 10.0).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID сообщения"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID пользователя, чью реакцию удалить"
          },
          {
            "in": "query",
            "name": "actor_chat_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID чата, чью реакцию удалить"
          }
        ],
        "operationId": "deleteMessageReaction",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deletemessagereaction",
          "description": "Official documentation"
        }
      }
    },
    "/editGeneralForumTopic": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Редактирует тему «Общее» в форуме.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Новое название темы (1-128 символов)"
          }
        ],
        "operationId": "editGeneralForumTopic",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editgeneralforumtopic",
          "description": "Official documentation"
        }
      }
    },
    "/editMessageWidgetData": {
      "post": {
        "tags": [
          "Widgets"
        ],
        "summary": "Изменяет состояние виджета в сообщении (Bot API 10.4).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата (если не указан inline_message_id)"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID сообщения с виджетом (если не указан inline_message_id)"
          },
          {
            "in": "query",
            "name": "inline_message_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Inline message ID"
          },
          {
            "in": "query",
            "name": "public_data",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новое общее состояние, 0-1024 байт (пустая строка = удалить, не указано = не менять)"
          },
          {
            "in": "query",
            "name": "chat_data",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новое состояние в этом чате, 0-1024 байт (пустая строка = удалить, не указано = не менять)"
          }
        ],
        "operationId": "editMessageWidgetData",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editmessagewidgetdata",
          "description": "Official documentation"
        }
      }
    },
    "/getBusinessConnection": {
      "post": {
        "tags": [
          "Other"
        ],
        "summary": "Получает информацию о бизнес-подключении.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: BusinessConnection"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          }
        ],
        "operationId": "getBusinessConnection",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getbusinessconnection",
          "description": "Official documentation"
        }
      }
    },
    "/getChatAdministrators": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Возвращает список администраторов чата.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Array of ChatMember"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "return_bots",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Включить ботов в результат (Bot API 10.0)"
          }
        ],
        "operationId": "getChatAdministrators",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getchatadministrators",
          "description": "Official documentation"
        }
      }
    },
    "/getMyShortDescription": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Возвращает краткое описание бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: BotShortDescription"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "language_code",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Код языка (IETF tag)"
          }
        ],
        "operationId": "getMyShortDescription",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getmyshortdescription",
          "description": "Official documentation"
        }
      }
    },
    "/hideGeneralForumTopic": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Скрывает тему «Общее» в форуме.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          }
        ],
        "operationId": "hideGeneralForumTopic",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#hidegeneralforumtopic",
          "description": "Official documentation"
        }
      }
    },
    "/setBusinessAccountBio": {
      "post": {
        "tags": [
          "Business"
        ],
        "summary": "Устанавливает описание бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "bio",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новое описание (0-140 символов)"
          }
        ],
        "operationId": "setBusinessAccountBio",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setbusinessaccountbio",
          "description": "Official documentation"
        }
      }
    },
    "/setMyShortDescription": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Устанавливает краткое описание бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "short_description",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новое краткое описание (пустая строка = удалить)"
          },
          {
            "in": "query",
            "name": "language_code",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Код языка (IETF tag)"
          }
        ],
        "operationId": "setMyShortDescription",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setmyshortdescription",
          "description": "Official documentation"
        }
      }
    },
    "/setPassportDataErrors": {
      "post": {
        "tags": [
          "Other"
        ],
        "summary": "Информирует пользователя об ошибках в Telegram Passport.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "errors",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of PassportElementError"
            },
            "required": true,
            "description": "JSON массив PassportElementError"
          }
        ],
        "operationId": "setPassportDataErrors",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setpassportdataerrors",
          "description": "Official documentation"
        }
      }
    },
    "/answerPreCheckoutQuery": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Отвечает на pre-checkout query.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "pre_checkout_query_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID pre-checkout query"
          },
          {
            "in": "query",
            "name": "ok",
            "schema": {
              "type": "boolean"
            },
            "required": true,
            "description": "true если всё ОК"
          },
          {
            "in": "query",
            "name": "error_message",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Сообщение об ошибке (если ok=false)"
          }
        ],
        "operationId": "answerPreCheckoutQuery",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#answerprecheckoutquery",
          "description": "Official documentation"
        }
      }
    },
    "/approveChatJoinRequest": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Одобряет заявку на вступление.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          }
        ],
        "operationId": "approveChatJoinRequest",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#approvechatjoinrequest",
          "description": "Official documentation"
        }
      }
    },
    "/closeGeneralForumTopic": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Закрывает тему «Общее» в форуме.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          }
        ],
        "operationId": "closeGeneralForumTopic",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#closegeneralforumtopic",
          "description": "Official documentation"
        }
      }
    },
    "/declineChatJoinRequest": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Отклоняет заявку на вступление.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          }
        ],
        "operationId": "declineChatJoinRequest",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#declinechatjoinrequest",
          "description": "Official documentation"
        }
      }
    },
    "/deleteBusinessMessages": {
      "post": {
        "tags": [
          "Business"
        ],
        "summary": "Удаляет сообщения от имени бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "message_ids",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of Integer"
            },
            "required": true,
            "description": "JSON массив ID сообщений [1,2,3]"
          }
        ],
        "operationId": "deleteBusinessMessages",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deletebusinessmessages",
          "description": "Official documentation"
        }
      }
    },
    "/deleteEphemeralMessage": {
      "post": {
        "tags": [
          "Ephemeral"
        ],
        "summary": "Удаляет эфемерное сообщение (Bot API 10.2).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "receiver_user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя, получившего сообщение"
          },
          {
            "in": "query",
            "name": "ephemeral_message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID эфемерного сообщения"
          }
        ],
        "operationId": "deleteEphemeralMessage",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deleteephemeralmessage",
          "description": "Official documentation"
        }
      }
    },
    "/editMessageReplyMarkup": {
      "post": {
        "tags": [
          "Edit"
        ],
        "summary": "Редактирует reply markup сообщения.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message or True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID сообщения"
          },
          {
            "in": "query",
            "name": "inline_message_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Inline message ID"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "editMessageReplyMarkup",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editmessagereplymarkup",
          "description": "Official documentation"
        }
      }
    },
    "/getCustomEmojiStickers": {
      "post": {
        "tags": [
          "Other"
        ],
        "summary": "Возвращает информацию о кастомных emoji.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Array of Sticker"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "custom_emoji_ids",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of String"
            },
            "required": true,
            "description": "JSON массив ID кастомных emoji"
          }
        ],
        "operationId": "getCustomEmojiStickers",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getcustomemojistickers",
          "description": "Official documentation"
        }
      }
    },
    "/removeChatVerification": {
      "post": {
        "tags": [
          "Other"
        ],
        "summary": "Снимает подтверждение с чата.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          }
        ],
        "operationId": "removeChatVerification",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#removechatverification",
          "description": "Official documentation"
        }
      }
    },
    "/removeUserVerification": {
      "post": {
        "tags": [
          "Other"
        ],
        "summary": "Снимает подтверждение с пользователя.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          }
        ],
        "operationId": "removeUserVerification",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#removeuserverification",
          "description": "Official documentation"
        }
      }
    },
    "/replaceManagedBotToken": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Заменяет токен управляемого бота (Bot API 9.6).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: String"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID управляемого бота"
          }
        ],
        "operationId": "replaceManagedBotToken",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#replacemanagedbottoken",
          "description": "Official documentation"
        }
      }
    },
    "/setBusinessAccountName": {
      "post": {
        "tags": [
          "Business"
        ],
        "summary": "Устанавливает имя бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "first_name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Имя (1-64)"
          },
          {
            "in": "query",
            "name": "last_name",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Фамилия (0-64)"
          }
        ],
        "operationId": "setBusinessAccountName",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setbusinessaccountname",
          "description": "Official documentation"
        }
      }
    },
    "/setStickerMaskPosition": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Изменяет позицию маски стикера.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "sticker",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "File ID стикера"
          },
          {
            "in": "query",
            "name": "mask_position",
            "schema": {
              "type": "string",
              "x-telegram-type": "MaskPosition"
            },
            "required": false,
            "description": "JSON объект MaskPosition"
          }
        ],
        "operationId": "setStickerMaskPosition",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setstickermaskposition",
          "description": "Official documentation"
        }
      }
    },
    "/setStickerSetThumbnail": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Устанавливает миниатюру набора стикеров.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название набора стикеров"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "thumbnail",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputFile or String"
            },
            "required": false,
            "description": "Миниатюра (InputFile или file_id)"
          },
          {
            "in": "query",
            "name": "format",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Формат: static, animated, video"
          }
        ],
        "operationId": "setStickerSetThumbnail",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setstickersetthumbnail",
          "description": "Official documentation"
        }
      }
    },
    "/editMessageLiveLocation": {
      "post": {
        "tags": [
          "Edit"
        ],
        "summary": "Редактирует живую локацию.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message or True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID сообщения"
          },
          {
            "in": "query",
            "name": "inline_message_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Inline message ID"
          },
          {
            "in": "query",
            "name": "latitude",
            "schema": {
              "type": "number"
            },
            "required": true,
            "description": "Широта"
          },
          {
            "in": "query",
            "name": "longitude",
            "schema": {
              "type": "number"
            },
            "required": true,
            "description": "Долгота"
          },
          {
            "in": "query",
            "name": "live_period",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Период живой локации в секундах"
          },
          {
            "in": "query",
            "name": "horizontal_accuracy",
            "schema": {
              "type": "number"
            },
            "required": false,
            "description": "Точность в метрах (0-1500)"
          },
          {
            "in": "query",
            "name": "heading",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Направление в градусах (1-360)"
          },
          {
            "in": "query",
            "name": "proximity_alert_radius",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Радиус предупреждения (1-100000)"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "editMessageLiveLocation",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editmessagelivelocation",
          "description": "Official documentation"
        }
      }
    },
    "/getBusinessAccountGifts": {
      "post": {
        "tags": [
          "Business"
        ],
        "summary": "Возвращает подарки бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: OwnedGifts"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "exclude_unsaved",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить подарки, не сохранённые в профиле"
          },
          {
            "in": "query",
            "name": "exclude_saved",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить подарки, сохранённые в профиле"
          },
          {
            "in": "query",
            "name": "exclude_unlimited",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить подарки с неограниченным тиражом"
          },
          {
            "in": "query",
            "name": "exclude_limited_upgradable",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить лимитированные подарки, которые можно улучшить"
          },
          {
            "in": "query",
            "name": "exclude_limited_non_upgradable",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить лимитированные подарки, которые нельзя улучшить"
          },
          {
            "in": "query",
            "name": "exclude_unique",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить уникальные подарки"
          },
          {
            "in": "query",
            "name": "exclude_from_blockchain",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Исключить подарки из блокчейна TON"
          },
          {
            "in": "query",
            "name": "sort_by_price",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Сортировать по цене, а не по дате отправки"
          },
          {
            "in": "query",
            "name": "offset",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Смещение для пагинации"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "Количество (1-100)"
          }
        ],
        "operationId": "getBusinessAccountGifts",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getbusinessaccountgifts",
          "description": "Official documentation"
        }
      }
    },
    "/giftPremiumSubscription": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Дарит подписку Telegram Premium.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "month_count",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Количество месяцев (1, 3, 6 или 12)"
          },
          {
            "in": "query",
            "name": "star_count",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Стоимость в Stars: 1000 за 3 мес., 1500 за 6 мес., 2500 за 12 мес."
          },
          {
            "in": "query",
            "name": "text",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Текст сообщения (0-255)"
          },
          {
            "in": "query",
            "name": "text_parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Режим парсинга текста"
          },
          {
            "in": "query",
            "name": "text_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          }
        ],
        "operationId": "giftPremiumSubscription",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#giftpremiumsubscription",
          "description": "Official documentation"
        }
      }
    },
    "/reopenGeneralForumTopic": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Переоткрывает тему «Общее» в форуме.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          }
        ],
        "operationId": "reopenGeneralForumTopic",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#reopengeneralforumtopic",
          "description": "Official documentation"
        }
      }
    },
    "/setStickerPositionInSet": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Перемещает стикер в наборе.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "sticker",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "File ID стикера"
          },
          {
            "in": "query",
            "name": "position",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Новая позиция (0-based)"
          }
        ],
        "operationId": "setStickerPositionInSet",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setstickerpositioninset",
          "description": "Official documentation"
        }
      }
    },
    "/stopMessageLiveLocation": {
      "post": {
        "tags": [
          "Edit"
        ],
        "summary": "Останавливает живую локацию.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Message or True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": false,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "message_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID сообщения"
          },
          {
            "in": "query",
            "name": "inline_message_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Inline message ID"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "stopMessageLiveLocation",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#stopmessagelivelocation",
          "description": "Official documentation"
        }
      }
    },
    "/unhideGeneralForumTopic": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Показывает скрытую тему «Общее» в форуме.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          }
        ],
        "operationId": "unhideGeneralForumTopic",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#unhidegeneralforumtopic",
          "description": "Official documentation"
        }
      }
    },
    "/editEphemeralMessageText": {
      "post": {
        "tags": [
          "Ephemeral"
        ],
        "summary": "Редактирует текст эфемерного сообщения (Bot API 10.2).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "receiver_user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя, получившего сообщение"
          },
          {
            "in": "query",
            "name": "ephemeral_message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID эфемерного сообщения"
          },
          {
            "in": "query",
            "name": "text",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новый текст (1-4096, обязателен если не указан rich_message)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity"
          },
          {
            "in": "query",
            "name": "rich_message",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputRichMessage"
            },
            "required": false,
            "description": "JSON объект InputRichMessage — обязателен, если не указан text (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "link_preview_options",
            "schema": {
              "type": "string",
              "x-telegram-type": "LinkPreviewOptions"
            },
            "required": false,
            "description": "JSON объект LinkPreviewOptions"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "editEphemeralMessageText",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editephemeralmessagetext",
          "description": "Official documentation"
        }
      }
    },
    "/editUserStarSubscription": {
      "post": {
        "tags": [
          "Payments"
        ],
        "summary": "Отменяет или возобновляет подписку в Telegram Stars.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "telegram_payment_charge_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID платежа в Telegram"
          },
          {
            "in": "query",
            "name": "is_canceled",
            "schema": {
              "type": "boolean"
            },
            "required": true,
            "description": "true = отменить продление подписки, false = разрешить продление"
          }
        ],
        "operationId": "editUserStarSubscription",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#edituserstarsubscription",
          "description": "Official documentation"
        }
      }
    },
    "/deleteAllMessageReactions": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Удаляет до 10000 реакций в группе/супергруппе (Bot API 10.0).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID пользователя, чьи реакции удалить"
          },
          {
            "in": "query",
            "name": "actor_chat_id",
            "schema": {
              "type": "integer"
            },
            "required": false,
            "description": "ID чата, чьи реакции удалить"
          }
        ],
        "operationId": "deleteAllMessageReactions",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deleteallmessagereactions",
          "description": "Official documentation"
        }
      }
    },
    "/deleteBusinessAccountGift": {
      "post": {
        "tags": [
          "Business"
        ],
        "summary": "Удаляет обычный подарок бизнес-аккаунта без получения Stars (Bot API 10.4).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "owned_gift_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID принадлежащего подарка"
          }
        ],
        "operationId": "deleteBusinessAccountGift",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#deletebusinessaccountgift",
          "description": "Official documentation"
        }
      }
    },
    "/editEphemeralMessageMedia": {
      "post": {
        "tags": [
          "Ephemeral"
        ],
        "summary": "Редактирует медиа эфемерного сообщения (Bot API 10.2).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "receiver_user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя, получившего сообщение"
          },
          {
            "in": "query",
            "name": "ephemeral_message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID эфемерного сообщения"
          },
          {
            "in": "query",
            "name": "media",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputMedia"
            },
            "required": true,
            "description": "JSON объект InputMedia"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "editEphemeralMessageMedia",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editephemeralmessagemedia",
          "description": "Official documentation"
        }
      }
    },
    "/getForumTopicIconStickers": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Возвращает стикеры для иконок тем форума.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Array of Sticker"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "operationId": "getForumTopicIconStickers",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getforumtopiciconstickers",
          "description": "Official documentation"
        }
      }
    },
    "/savePreparedInlineMessage": {
      "post": {
        "tags": [
          "Other"
        ],
        "summary": "Сохраняет подготовленное inline-сообщение.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: PreparedInlineMessage"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "result",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineQueryResult"
            },
            "required": true,
            "description": "JSON объект InlineQueryResult"
          },
          {
            "in": "query",
            "name": "allow_user_chats",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить пользовательские чаты"
          },
          {
            "in": "query",
            "name": "allow_bot_chats",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить чаты с ботами"
          },
          {
            "in": "query",
            "name": "allow_group_chats",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить групповые чаты"
          },
          {
            "in": "query",
            "name": "allow_channel_chats",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Разрешить каналы"
          }
        ],
        "operationId": "savePreparedInlineMessage",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#savepreparedinlinemessage",
          "description": "Official documentation"
        }
      }
    },
    "/sendChatJoinRequestWebApp": {
      "post": {
        "tags": [
          "Callbacks"
        ],
        "summary": "Показывает Mini App при запросе на вступление в чат (Bot API 10.1).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_join_request_query_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID запроса на вступление"
          },
          {
            "in": "query",
            "name": "web_app_url",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "HTTPS URL Mini App для открытия"
          }
        ],
        "operationId": "sendChatJoinRequestWebApp",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#sendchatjoinrequestwebapp",
          "description": "Official documentation"
        }
      }
    },
    "/answerChatJoinRequestQuery": {
      "post": {
        "tags": [
          "Callbacks"
        ],
        "summary": "Отвечает на запрос на вступление в чат (Bot API 10.1).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_join_request_query_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID запроса на вступление"
          },
          {
            "in": "query",
            "name": "result",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Результат: approve, decline или queue"
          }
        ],
        "operationId": "answerChatJoinRequestQuery",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#answerchatjoinrequestquery",
          "description": "Official documentation"
        }
      }
    },
    "/getChatShareThemeBackdrops": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Возвращает фоны для темы экрана «Поделиться ссылкой» (Bot API 10.4).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: ChatShareThemeBackdrops"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "operationId": "getChatShareThemeBackdrops",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getchatsharethemebackdrops",
          "description": "Official documentation"
        }
      }
    },
    "/savePreparedKeyboardButton": {
      "post": {
        "tags": [
          "Other"
        ],
        "summary": "Сохраняет кнопку клавиатуры для Mini Apps.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: PreparedKeyboardButton"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "button",
            "schema": {
              "type": "string",
              "x-telegram-type": "KeyboardButton"
            },
            "required": true,
            "description": "JSON объект KeyboardButton (типа request_users, request_chat или request_managed_bot)"
          }
        ],
        "operationId": "savePreparedKeyboardButton",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#savepreparedkeyboardbutton",
          "description": "Official documentation"
        }
      }
    },
    "/setBusinessAccountUsername": {
      "post": {
        "tags": [
          "Business"
        ],
        "summary": "Устанавливает username бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "username",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новый username"
          }
        ],
        "operationId": "setBusinessAccountUsername",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setbusinessaccountusername",
          "description": "Official documentation"
        }
      }
    },
    "/unpinAllForumTopicMessages": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Открепляет все сообщения в теме форума.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "message_thread_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID темы форума"
          }
        ],
        "operationId": "unpinAllForumTopicMessages",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#unpinallforumtopicmessages",
          "description": "Official documentation"
        }
      }
    },
    "/editEphemeralMessageCaption": {
      "post": {
        "tags": [
          "Ephemeral"
        ],
        "summary": "Редактирует подпись эфемерного сообщения (Bot API 10.2).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "receiver_user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя, получившего сообщение"
          },
          {
            "in": "query",
            "name": "ephemeral_message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID эфемерного сообщения"
          },
          {
            "in": "query",
            "name": "caption",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новая подпись (0-1024)"
          },
          {
            "in": "query",
            "name": "parse_mode",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "HTML, Markdown, MarkdownV2"
          },
          {
            "in": "query",
            "name": "caption_entities",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of MessageEntity"
            },
            "required": false,
            "description": "JSON массив MessageEntity для подписи"
          },
          {
            "in": "query",
            "name": "show_caption_above_media",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Показать подпись над медиа (Bot API 10.3)"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "editEphemeralMessageCaption",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editephemeralmessagecaption",
          "description": "Official documentation"
        }
      }
    },
    "/getManagedBotAccessSettings": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Получает настройки доступа управляемого бота (Bot API 10.0).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: BotAccessSettings"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID управляемого бота"
          }
        ],
        "operationId": "getManagedBotAccessSettings",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getmanagedbotaccesssettings",
          "description": "Official documentation"
        }
      }
    },
    "/getUserPersonalChatMessages": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Получает последние сообщения из личного чата пользователя (Bot API 10.0).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: Array of Message"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "limit",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Макс. количество сообщений (1-20)"
          }
        ],
        "operationId": "getUserPersonalChatMessages",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getuserpersonalchatmessages",
          "description": "Official documentation"
        }
      }
    },
    "/setManagedBotAccessSettings": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Устанавливает настройки доступа управляемого бота (Bot API 10.0).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID управляемого бота"
          },
          {
            "in": "query",
            "name": "is_access_restricted",
            "schema": {
              "type": "boolean"
            },
            "required": true,
            "description": "Ограничить доступ (только выбранные пользователи)"
          },
          {
            "in": "query",
            "name": "added_user_ids",
            "schema": {
              "type": "string",
              "x-telegram-type": "Array of Integer"
            },
            "required": false,
            "description": "JSON массив ID пользователей с доступом (макс. 10)"
          }
        ],
        "operationId": "setManagedBotAccessSettings",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setmanagedbotaccesssettings",
          "description": "Official documentation"
        }
      }
    },
    "/transferBusinessAccountStars": {
      "post": {
        "tags": [
          "Business"
        ],
        "summary": "Переводит Stars с бизнес-аккаунта на баланс бота.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "star_count",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Количество Stars для перевода"
          }
        ],
        "operationId": "transferBusinessAccountStars",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#transferbusinessaccountstars",
          "description": "Official documentation"
        }
      }
    },
    "/getBusinessAccountStarBalance": {
      "post": {
        "tags": [
          "Business"
        ],
        "summary": "Возвращает баланс Stars бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: StarAmount"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          }
        ],
        "operationId": "getBusinessAccountStarBalance",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getbusinessaccountstarbalance",
          "description": "Official documentation"
        }
      }
    },
    "/editChatSubscriptionInviteLink": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Редактирует ссылку-приглашение на подписку.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: ChatInviteLink"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID канала"
          },
          {
            "in": "query",
            "name": "invite_link",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Ссылка-приглашение для редактирования"
          },
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Новое название ссылки"
          }
        ],
        "operationId": "editChatSubscriptionInviteLink",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editchatsubscriptioninvitelink",
          "description": "Official documentation"
        }
      }
    },
    "/setBusinessAccountGiftSettings": {
      "post": {
        "tags": [
          "Business"
        ],
        "summary": "Настраивает подарки бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "show_gift_button",
            "schema": {
              "type": "boolean"
            },
            "required": true,
            "description": "Показывать кнопку подарков"
          },
          {
            "in": "query",
            "name": "accepted_gift_types",
            "schema": {
              "type": "string",
              "x-telegram-type": "AcceptedGiftTypes"
            },
            "required": true,
            "description": "JSON объект AcceptedGiftTypes"
          }
        ],
        "operationId": "setBusinessAccountGiftSettings",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setbusinessaccountgiftsettings",
          "description": "Official documentation"
        }
      }
    },
    "/setBusinessAccountProfilePhoto": {
      "post": {
        "tags": [
          "Business"
        ],
        "summary": "Устанавливает фото бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "photo",
            "schema": {
              "type": "string",
              "x-telegram-type": "InputProfilePhoto"
            },
            "required": true,
            "description": "Фото профиля (InputProfilePhoto)"
          },
          {
            "in": "query",
            "name": "is_public",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Публичное фото — видно, даже если основное скрыто настройками приватности"
          }
        ],
        "operationId": "setBusinessAccountProfilePhoto",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setbusinessaccountprofilephoto",
          "description": "Official documentation"
        }
      }
    },
    "/editEphemeralMessageReplyMarkup": {
      "post": {
        "tags": [
          "Ephemeral"
        ],
        "summary": "Редактирует кнопки эфемерного сообщения (Bot API 10.2).",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          },
          {
            "in": "query",
            "name": "receiver_user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя, получившего сообщение"
          },
          {
            "in": "query",
            "name": "ephemeral_message_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID эфемерного сообщения"
          },
          {
            "in": "query",
            "name": "reply_markup",
            "schema": {
              "type": "string",
              "x-telegram-type": "InlineKeyboardMarkup"
            },
            "required": false,
            "description": "JSON: InlineKeyboardMarkup"
          }
        ],
        "operationId": "editEphemeralMessageReplyMarkup",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#editephemeralmessagereplymarkup",
          "description": "Official documentation"
        }
      }
    },
    "/getMyDefaultAdministratorRights": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Возвращает текущие права администратора по умолчанию.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: ChatAdministratorRights"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "for_channels",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "true = для каналов, false = для групп"
          }
        ],
        "operationId": "getMyDefaultAdministratorRights",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#getmydefaultadministratorrights",
          "description": "Official documentation"
        }
      }
    },
    "/setChatAdministratorCustomTitle": {
      "post": {
        "tags": [
          "Admin"
        ],
        "summary": "Устанавливает кастомный титул администратора.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата"
          },
          {
            "in": "query",
            "name": "user_id",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "ID пользователя"
          },
          {
            "in": "query",
            "name": "custom_title",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Новый титул (0-16 символов)"
          }
        ],
        "operationId": "setChatAdministratorCustomTitle",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setchatadministratorcustomtitle",
          "description": "Official documentation"
        }
      }
    },
    "/setMyDefaultAdministratorRights": {
      "post": {
        "tags": [
          "Bot Info"
        ],
        "summary": "Устанавливает права администратора по умолчанию.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "rights",
            "schema": {
              "type": "string",
              "x-telegram-type": "ChatAdministratorRights"
            },
            "required": false,
            "description": "JSON объект ChatAdministratorRights"
          },
          {
            "in": "query",
            "name": "for_channels",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "true = для каналов, false = для групп"
          }
        ],
        "operationId": "setMyDefaultAdministratorRights",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setmydefaultadministratorrights",
          "description": "Official documentation"
        }
      }
    },
    "/createChatSubscriptionInviteLink": {
      "post": {
        "tags": [
          "Chat"
        ],
        "summary": "Создаёт ссылку-приглашение на подписку.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: ChatInviteLink"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID канала"
          },
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "Название ссылки"
          },
          {
            "in": "query",
            "name": "subscription_period",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Период подписки в секундах"
          },
          {
            "in": "query",
            "name": "subscription_price",
            "schema": {
              "type": "integer"
            },
            "required": true,
            "description": "Цена подписки в Telegram Stars"
          }
        ],
        "operationId": "createChatSubscriptionInviteLink",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#createchatsubscriptioninvitelink",
          "description": "Official documentation"
        }
      }
    },
    "/removeBusinessAccountProfilePhoto": {
      "post": {
        "tags": [
          "Business"
        ],
        "summary": "Удаляет фото бизнес-аккаунта.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "business_connection_id",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "ID бизнес-подключения"
          },
          {
            "in": "query",
            "name": "is_public",
            "schema": {
              "type": "boolean"
            },
            "required": false,
            "description": "Удалить публичное фото вместо основного"
          }
        ],
        "operationId": "removeBusinessAccountProfilePhoto",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#removebusinessaccountprofilephoto",
          "description": "Official documentation"
        }
      }
    },
    "/setCustomEmojiStickerSetThumbnail": {
      "post": {
        "tags": [
          "Stickers"
        ],
        "summary": "Устанавливает миниатюру набора кастомных emoji.",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "name",
            "schema": {
              "type": "string"
            },
            "required": true,
            "description": "Название набора стикеров"
          },
          {
            "in": "query",
            "name": "custom_emoji_id",
            "schema": {
              "type": "string"
            },
            "required": false,
            "description": "ID кастомного emoji для миниатюры"
          }
        ],
        "operationId": "setCustomEmojiStickerSetThumbnail",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#setcustomemojistickersetthumbnail",
          "description": "Official documentation"
        }
      }
    },
    "/unpinAllGeneralForumTopicMessages": {
      "post": {
        "tags": [
          "Forum"
        ],
        "summary": "Открепляет все сообщения в теме «Общее».",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "result": {}
                  }
                }
              }
            },
            "description": "OK — result: True"
          },
          "400": {
            "description": "Bad Request"
          },
          "401": {
            "description": "Unauthorized — invalid token"
          },
          "429": {
            "description": "Too Many Requests"
          }
        },
        "parameters": [
          {
            "in": "query",
            "name": "chat_id",
            "schema": {
              "type": "string",
              "x-telegram-type": "Integer or String"
            },
            "required": true,
            "description": "ID чата или @username"
          }
        ],
        "operationId": "unpinAllGeneralForumTopicMessages",
        "externalDocs": {
          "url": "https://core.telegram.org/bots/api#unpinallgeneralforumtopicmessages",
          "description": "Official documentation"
        }
      }
    }
  },
  "openapi": "3.1.0",
  "servers": [
    {
      "url": "https://api.telegram.org/bot{token}",
      "variables": {
        "token": {
          "default": "",
          "description": "Bot Token"
        }
      }
    }
  ],
  "security": [
    {
      "botToken": []
    }
  ],
  "components": {
    "securitySchemes": {
      "botToken": {
        "in": "query",
        "name": "token",
        "type": "apiKey",
        "description": "Bot token from @BotFather. Inserted into the request path /bot<token>/."
      }
    }
  }
};
