<!-- @fileoverview Автоматическая карточка реального действия MCP. -->
# `update_node`

Обновить ноду в project.json по id. Без sheet_id ищет ноду по всем листам; если не найдена — ошибка (не silent ok)

Раздел: scenario. Транспорт: http, stdio.

## Параметры

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "project_json": {
      "anyOf": [
        {
          "type": "string"
        },
        {
          "type": "object",
          "propertyNames": {
            "type": "string"
          },
          "additionalProperties": {}
        }
      ]
    },
    "node_id": {
      "type": "string"
    },
    "patch": {
      "type": "object",
      "properties": {
        "type": {
          "type": "string",
          "enum": [
            "start",
            "message",
            "command",
            "command_trigger",
            "text_trigger",
            "incoming_message_trigger",
            "incoming_callback_trigger",
            "outgoing_message_trigger",
            "group_message_trigger",
            "member_trigger",
            "callback_trigger",
            "managed_bot_updated_trigger",
            "schedule_trigger",
            "api_trigger",
            "sticker",
            "voice",
            "animation",
            "location",
            "contact",
            "pin_message",
            "unpin_message",
            "delete_message",
            "forward_message",
            "ban_user",
            "unban_user",
            "mute_user",
            "unmute_user",
            "kick_user",
            "promote_user",
            "demote_user",
            "admin_rights",
            "photo",
            "video",
            "audio",
            "document",
            "keyboard",
            "input",
            "condition",
            "broadcast",
            "client_auth",
            "media",
            "create_forum_topic",
            "http_request",
            "get_managed_bot_token",
            "answer_callback_query",
            "edit_message",
            "set_variable",
            "psql_query",
            "convert_file",
            "loop",
            "bot_table",
            "delay",
            "api_response",
            "userbot_message",
            "userbot_click_button",
            "userbot_inline_query",
            "userbot_edit_trigger",
            "parallel_split",
            "stop_processing",
            "rate_counter",
            "code",
            "comment",
            "send_invoice",
            "create_invoice_link",
            "refund_stars",
            "edit_star_subscription",
            "get_star_balance",
            "successful_payment_trigger"
          ]
        },
        "position": {
          "type": "object",
          "properties": {
            "x": {
              "type": "number"
            },
            "y": {
              "type": "number"
            }
          },
          "required": [
            "x",
            "y"
          ]
        },
        "data": {
          "type": "object",
          "properties": {
            "userbotEntity": {
              "type": "string"
            },
            "userbotEntitySource": {
              "type": "string"
            },
            "userbotEntityVariable": {
              "type": "string"
            },
            "userbotRecipients": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "messageId": {
              "type": "string"
            },
            "clickMode": {
              "type": "string",
              "enum": [
                "text",
                "data",
                "index"
              ]
            },
            "clickDelivery": {
              "type": "string",
              "enum": [
                "fire_and_forget",
                "await"
              ]
            },
            "clickValue": {
              "type": "string"
            },
            "responseStrategy": {
              "type": "string",
              "enum": [
                "first",
                "longest",
                "regex_match",
                "last",
                "edit",
                "new_message"
              ]
            },
            "responseWaitSeconds": {
              "type": "number"
            },
            "responseFilterRegex": {
              "type": "string"
            },
            "responseFloorMessageIdVar": {
              "type": "string"
            },
            "saveAlertTo": {
              "type": "string"
            },
            "saveButtonsTo": {
              "type": "string"
            },
            "saveHasMediaTo": {
              "type": "string"
            },
            "saveMediaTo": {
              "type": "string"
            },
            "saveResponseIdTo": {
              "type": "string"
            },
            "saveResponseTextTo": {
              "type": "string"
            },
            "botUsername": {
              "type": "string"
            },
            "targetChat": {
              "type": "string"
            },
            "sendToSameChat": {
              "type": "boolean"
            },
            "resultIndex": {
              "type": "string"
            },
            "saveResultTitleTo": {
              "type": "string"
            },
            "saveResultDescTo": {
              "type": "string"
            },
            "filterType": {
              "type": "string",
              "enum": [
                "any",
                "contains",
                "regex"
              ]
            },
            "filterValue": {
              "type": "string"
            },
            "saveTextTo": {
              "type": "string"
            },
            "saveChatIdTo": {
              "type": "string"
            },
            "saveSenderIdTo": {
              "type": "string"
            },
            "commandTriggerMigrated": {
              "type": "boolean"
            },
            "synonymsMigrated": {
              "type": "boolean"
            },
            "conditionalMessagesMigrated": {
              "type": "boolean"
            },
            "inputMigrated": {
              "type": "boolean"
            },
            "keyboardMigrated": {
              "type": "boolean"
            },
            "command": {
              "type": "string"
            },
            "deepLinkParam": {
              "type": "string"
            },
            "deepLinkMatchMode": {
              "type": "string",
              "enum": [
                "exact",
                "startsWith"
              ]
            },
            "deepLinkSaveToVar": {
              "type": "boolean"
            },
            "deepLinkVarName": {
              "type": "string"
            },
            "commentColor": {
              "type": "string",
              "enum": [
                "yellow",
                "blue",
                "green",
                "pink",
                "gray"
              ]
            },
            "rules": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "mode": {
                    "type": "string",
                    "enum": [
                      "interval",
                      "weekday",
                      "monthday",
                      "cron"
                    ]
                  },
                  "intervalMinutes": {
                    "type": "number"
                  },
                  "days": {
                    "type": "array",
                    "items": {
                      "type": "string"
                    }
                  },
                  "hour": {
                    "type": "number"
                  },
                  "minute": {
                    "type": "number"
                  },
                  "monthDays": {
                    "type": "array",
                    "items": {
                      "type": "number"
                    }
                  },
                  "cronExpression": {
                    "type": "string"
                  }
                },
                "required": [
                  "mode"
                ],
                "additionalProperties": {}
              }
            },
            "timezone": {
              "type": "string"
            },
            "runOnStart": {
              "type": "boolean"
            },
            "enabled": {
              "type": "boolean"
            },
            "description": {
              "type": "string"
            },
            "messageText": {
              "type": "string"
            },
            "imageUrl": {
              "type": "string"
            },
            "videoUrl": {
              "type": "string"
            },
            "audioUrl": {
              "type": "string"
            },
            "documentUrl": {
              "type": "string"
            },
            "documentName": {
              "type": "string"
            },
            "mediaCaption": {
              "type": "string"
            },
            "keyboardType": {
              "type": "string",
              "enum": [
                "reply",
                "inline",
                "none"
              ]
            },
            "keyboardNodeId": {
              "type": "string"
            },
            "seconds": {
              "type": "string"
            },
            "unit": {
              "type": "string",
              "enum": [
                "seconds",
                "minutes",
                "hours",
                "days",
                "weeks"
              ]
            },
            "mode": {
              "type": "string",
              "enum": [
                "blocking",
                "background"
              ]
            },
            "buttons": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string"
                  },
                  "text": {
                    "type": "string"
                  },
                  "action": {
                    "default": "goto",
                    "type": "string",
                    "enum": [
                      "goto",
                      "command",
                      "url",
                      "contact",
                      "location",
                      "selection",
                      "complete",
                      "default",
                      "copy_text",
                      "web_app",
                      "request_managed_bot",
                      "pay"
                    ]
                  },
                  "copyText": {
                    "type": "string"
                  },
                  "webAppUrl": {
                    "type": "string"
                  },
                  "target": {
                    "type": "string"
                  },
                  "url": {
                    "type": "string"
                  },
                  "requestContact": {
                    "type": "boolean"
                  },
                  "requestLocation": {
                    "type": "boolean"
                  },
                  "buttonType": {
                    "default": "normal",
                    "type": "string",
                    "enum": [
                      "normal",
                      "option",
                      "complete"
                    ]
                  },
                  "skipDataCollection": {
                    "default": false,
                    "type": "boolean"
                  },
                  "hideAfterClick": {
                    "default": false,
                    "type": "boolean"
                  },
                  "customCallbackData": {
                    "type": "string"
                  },
                  "style": {
                    "type": "string",
                    "enum": [
                      "primary",
                      "success",
                      "danger"
                    ]
                  },
                  "suggestedBotName": {
                    "type": "string"
                  },
                  "suggestedBotUsername": {
                    "type": "string"
                  },
                  "selectionGroup": {
                    "type": "string"
                  }
                },
                "required": [
                  "id",
                  "text"
                ]
              }
            },
            "shuffleButtons": {
              "type": "boolean"
            },
            "enableDynamicButtons": {
              "type": "boolean"
            },
            "dynamicButtons": {
              "type": "object",
              "properties": {
                "sourceVariable": {
                  "default": "",
                  "type": "string"
                },
                "arrayPath": {
                  "default": "",
                  "type": "string"
                },
                "textTemplate": {
                  "default": "",
                  "type": "string"
                },
                "callbackTemplate": {
                  "default": "",
                  "type": "string"
                },
                "afterClick": {
                  "default": "keep",
                  "type": "string",
                  "enum": [
                    "keep",
                    "hide_button",
                    "hide_keyboard"
                  ]
                },
                "styleMode": {
                  "default": "none",
                  "type": "string",
                  "enum": [
                    "field",
                    "template",
                    "none"
                  ]
                },
                "styleField": {
                  "default": "",
                  "type": "string"
                },
                "styleTemplate": {
                  "default": "",
                  "type": "string"
                },
                "columns": {
                  "default": 2,
                  "type": "number",
                  "minimum": 1,
                  "maximum": 12
                }
              },
              "additionalProperties": {}
            },
            "keyboardLayout": {
              "type": "object",
              "properties": {
                "rows": {
                  "default": [],
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "buttonIds": {
                        "type": "array",
                        "items": {
                          "type": "string"
                        }
                      }
                    },
                    "required": [
                      "buttonIds"
                    ]
                  }
                },
                "columns": {
                  "default": 2,
                  "type": "number",
                  "minimum": 1,
                  "maximum": 12
                },
                "autoLayout": {
                  "default": true,
                  "type": "boolean"
                }
              }
            },
            "oneTimeKeyboard": {
              "type": "boolean"
            },
            "resizeKeyboard": {
              "type": "boolean"
            },
            "markdown": {
              "type": "boolean"
            },
            "formatMode": {
              "type": "string",
              "enum": [
                "html",
                "markdown",
                "none"
              ]
            },
            "disableLinkPreview": {
              "type": "boolean"
            },
            "synonyms": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "matchMode": {
              "type": "string",
              "enum": [
                "exact",
                "contains",
                "fuzzy"
              ]
            },
            "adminOnly": {
              "type": "boolean"
            },
            "requiresAuth": {
              "type": "boolean"
            },
            "showInMenu": {
              "type": "boolean"
            },
            "saveCommandArgsTo": {
              "type": "string"
            },
            "commandTimeout": {
              "type": "number"
            },
            "cooldownTime": {
              "type": "number"
            },
            "maxUsagesPerDay": {
              "type": "number"
            },
            "customParameters": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "targetMessageId": {
              "type": "string"
            },
            "sourceMessageId": {
              "type": "string"
            },
            "messageIdSource": {
              "type": "string",
              "enum": [
                "manual",
                "variable",
                "last_message",
                "current_message",
                "last_bot_message",
                "reply_message",
                "range_from_reply",
                "last_n",
                "custom",
                "last"
              ]
            },
            "messageIdManual": {
              "type": "string"
            },
            "lastNCount": {
              "type": "string"
            },
            "chatIdSource": {
              "type": "string",
              "enum": [
                "current_chat",
                "custom"
              ]
            },
            "chatIdManual": {
              "type": "string"
            },
            "ignoreErrors": {
              "type": "boolean"
            },
            "bulkDelete": {
              "type": "boolean"
            },
            "bulkMessageIdsVariable": {
              "type": "string"
            },
            "sourceMessageIdSource": {
              "type": "string",
              "enum": [
                "current_message",
                "last_message",
                "manual",
                "variable"
              ]
            },
            "sourceMessageNodeId": {
              "type": "string"
            },
            "sourceMessageVariableName": {
              "type": "string"
            },
            "variableName": {
              "type": "string"
            },
            "disableNotification": {
              "type": "boolean"
            },
            "hideAuthor": {
              "type": "boolean"
            },
            "targetChatId": {
              "type": "string"
            },
            "targetChatIdSource": {
              "type": "string",
              "enum": [
                "manual",
                "variable",
                "admin_ids"
              ]
            },
            "targetChatVariableName": {
              "type": "string"
            },
            "targetChatTargets": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string"
                  },
                  "targetChatIdSource": {
                    "default": "manual",
                    "type": "string",
                    "enum": [
                      "manual",
                      "variable",
                      "admin_ids"
                    ]
                  },
                  "targetChatId": {
                    "type": "string"
                  },
                  "targetChatVariableName": {
                    "type": "string"
                  },
                  "targetChatType": {
                    "type": "string",
                    "enum": [
                      "user",
                      "group"
                    ]
                  },
                  "targetThreadId": {
                    "type": "string"
                  }
                },
                "required": [
                  "id"
                ]
              }
            },
            "targetThreadId": {
              "type": "string"
            },
            "targetThreadIdSource": {
              "type": "string",
              "enum": [
                "manual",
                "variable"
              ]
            },
            "targetThreadIdVariable": {
              "type": "string"
            },
            "targetUserId": {
              "type": "string"
            },
            "userIdSource": {
              "type": "string",
              "enum": [
                "manual",
                "variable",
                "last_message",
                "current_user",
                "reply_user",
                "custom"
              ]
            },
            "userIdManual": {
              "type": "string"
            },
            "userVariableName": {
              "type": "string"
            },
            "targetGroupId": {
              "type": "string"
            },
            "stickerUrl": {
              "type": "string"
            },
            "stickerFileId": {
              "type": "string"
            },
            "voiceUrl": {
              "type": "string"
            },
            "animationUrl": {
              "type": "string"
            },
            "latitude": {
              "type": "number"
            },
            "longitude": {
              "type": "number"
            },
            "title": {
              "type": "string"
            },
            "address": {
              "type": "string"
            },
            "foursquareId": {
              "type": "string"
            },
            "foursquareType": {
              "type": "string"
            },
            "mapService": {
              "type": "string",
              "enum": [
                "yandex",
                "google",
                "2gis",
                "custom"
              ]
            },
            "yandexMapUrl": {
              "type": "string"
            },
            "googleMapUrl": {
              "type": "string"
            },
            "gisMapUrl": {
              "type": "string"
            },
            "mapZoom": {
              "type": "number",
              "minimum": 1,
              "maximum": 20
            },
            "showDirections": {
              "type": "boolean"
            },
            "generateMapPreview": {
              "type": "boolean"
            },
            "phoneNumber": {
              "type": "string"
            },
            "firstName": {
              "type": "string"
            },
            "lastName": {
              "type": "string"
            },
            "userId": {
              "type": "number"
            },
            "vcard": {
              "type": "string"
            },
            "question": {
              "type": "string"
            },
            "options": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "allowsMultipleAnswers": {
              "type": "boolean"
            },
            "anonymousVoting": {
              "type": "boolean"
            },
            "emoji": {
              "type": "string"
            },
            "mediaDuration": {
              "type": "number"
            },
            "width": {
              "type": "number"
            },
            "height": {
              "type": "number"
            },
            "performer": {
              "type": "string"
            },
            "fileSize": {
              "type": "number"
            },
            "filename": {
              "type": "string"
            },
            "inputType": {
              "type": "string",
              "enum": [
                "text",
                "number",
                "email",
                "phone",
                "photo",
                "video",
                "audio",
                "document",
                "location",
                "contact",
                "any"
              ]
            },
            "responseType": {
              "type": "string",
              "enum": [
                "text",
                "buttons"
              ]
            },
            "responseOptions": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string"
                  },
                  "text": {
                    "type": "string"
                  },
                  "value": {
                    "type": "string"
                  },
                  "action": {
                    "default": "goto",
                    "type": "string",
                    "enum": [
                      "goto",
                      "command",
                      "url"
                    ]
                  },
                  "target": {
                    "type": "string"
                  },
                  "url": {
                    "type": "string"
                  }
                },
                "required": [
                  "id",
                  "text"
                ]
              }
            },
            "allowMultipleSelection": {
              "type": "boolean"
            },
            "multiSelectVariable": {
              "type": "string"
            },
            "continueButtonText": {
              "type": "string"
            },
            "continueButtonTarget": {
              "type": "string"
            },
            "inputVariable": {
              "type": "string"
            },
            "inputPrompt": {
              "type": "string"
            },
            "inputValidation": {
              "type": "string"
            },
            "inputRequired": {
              "type": "boolean"
            },
            "inputTimeout": {
              "type": "number"
            },
            "inputTimeoutMessage": {
              "type": "string"
            },
            "inputRetryMessage": {
              "type": "string"
            },
            "inputSuccessMessage": {
              "type": "string"
            },
            "enableConditionalMessages": {
              "type": "boolean"
            },
            "conditionalMessages": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string"
                  },
                  "condition": {
                    "default": "user_data_exists",
                    "type": "string",
                    "enum": [
                      "user_data_exists",
                      "user_data_equals",
                      "user_data_not_exists",
                      "user_data_contains",
                      "first_time",
                      "returning_user"
                    ]
                  },
                  "variableName": {
                    "type": "string"
                  },
                  "variableNames": {
                    "default": [],
                    "type": "array",
                    "items": {
                      "type": "string"
                    }
                  },
                  "logicOperator": {
                    "default": "AND",
                    "type": "string",
                    "enum": [
                      "AND",
                      "OR"
                    ]
                  },
                  "expectedValue": {
                    "type": "string"
                  },
                  "messageText": {
                    "type": "string"
                  },
                  "formatMode": {
                    "default": "text",
                    "type": "string",
                    "enum": [
                      "text",
                      "markdown",
                      "html"
                    ]
                  },
                  "keyboardType": {
                    "default": "none",
                    "type": "string",
                    "enum": [
                      "reply",
                      "inline",
                      "none"
                    ]
                  },
                  "buttons": {
                    "type": "array",
                    "items": {
                      "type": "object",
                      "properties": {
                        "id": {
                          "type": "string"
                        },
                        "text": {
                          "type": "string"
                        },
                        "action": {
                          "default": "goto",
                          "type": "string",
                          "enum": [
                            "goto",
                            "command",
                            "url",
                            "contact",
                            "location",
                            "selection",
                            "complete",
                            "default",
                            "copy_text",
                            "web_app",
                            "request_managed_bot",
                            "pay"
                          ]
                        },
                        "copyText": {
                          "type": "string"
                        },
                        "webAppUrl": {
                          "type": "string"
                        },
                        "target": {
                          "type": "string"
                        },
                        "url": {
                          "type": "string"
                        },
                        "requestContact": {
                          "type": "boolean"
                        },
                        "requestLocation": {
                          "type": "boolean"
                        },
                        "buttonType": {
                          "default": "normal",
                          "type": "string",
                          "enum": [
                            "normal",
                            "option",
                            "complete"
                          ]
                        },
                        "skipDataCollection": {
                          "default": false,
                          "type": "boolean"
                        },
                        "hideAfterClick": {
                          "default": false,
                          "type": "boolean"
                        },
                        "customCallbackData": {
                          "type": "string"
                        },
                        "style": {
                          "type": "string",
                          "enum": [
                            "primary",
                            "success",
                            "danger"
                          ]
                        },
                        "suggestedBotName": {
                          "type": "string"
                        },
                        "suggestedBotUsername": {
                          "type": "string"
                        },
                        "selectionGroup": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "id",
                        "text"
                      ]
                    }
                  },
                  "resizeKeyboard": {
                    "default": true,
                    "type": "boolean"
                  },
                  "oneTimeKeyboard": {
                    "default": false,
                    "type": "boolean"
                  },
                  "collectUserInput": {
                    "default": false,
                    "type": "boolean"
                  },
                  "enableTextInput": {
                    "default": false,
                    "type": "boolean"
                  },
                  "enablePhotoInput": {
                    "default": false,
                    "type": "boolean"
                  },
                  "enableVideoInput": {
                    "default": false,
                    "type": "boolean"
                  },
                  "enableAudioInput": {
                    "default": false,
                    "type": "boolean"
                  },
                  "enableDocumentInput": {
                    "default": false,
                    "type": "boolean"
                  },
                  "inputVariable": {
                    "type": "string"
                  },
                  "photoInputVariable": {
                    "type": "string"
                  },
                  "videoInputVariable": {
                    "type": "string"
                  },
                  "audioInputVariable": {
                    "type": "string"
                  },
                  "documentInputVariable": {
                    "type": "string"
                  },
                  "waitForTextInput": {
                    "default": false,
                    "type": "boolean"
                  },
                  "textInputVariable": {
                    "type": "string"
                  },
                  "nextNodeAfterInput": {
                    "type": "string"
                  },
                  "priority": {
                    "default": 0,
                    "type": "number"
                  }
                },
                "required": [
                  "id",
                  "messageText"
                ]
              }
            },
            "fallbackMessage": {
              "type": "string"
            },
            "saveToDatabase": {
              "type": "boolean"
            },
            "allowSkip": {
              "type": "boolean"
            },
            "collectUserInput": {
              "type": "boolean"
            },
            "inputTargetNodeId": {
              "type": "string"
            },
            "inputButtonType": {
              "type": "string",
              "enum": [
                "inline",
                "reply"
              ]
            },
            "enableAutoTransition": {
              "type": "boolean"
            },
            "autoTransitionTo": {
              "type": "string"
            },
            "sourceNodeId": {
              "type": "string"
            },
            "minLength": {
              "type": "number"
            },
            "maxLength": {
              "type": "number"
            },
            "placeholder": {
              "type": "string"
            },
            "defaultValue": {
              "type": "string"
            },
            "appendVariable": {
              "type": "boolean"
            },
            "saveMediaMetadata": {
              "type": "boolean"
            },
            "mediaMetadataSuffixes": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "mediaMetadataCustomNames": {
              "type": "object",
              "propertyNames": {
                "type": "string"
              },
              "additionalProperties": {
                "type": "string"
              }
            },
            "variableFilters": {
              "type": "object",
              "propertyNames": {
                "type": "string"
              },
              "additionalProperties": {
                "type": "string"
              }
            },
            "enableUserActions": {
              "type": "boolean"
            },
            "actionTrigger": {
              "type": "string",
              "enum": [
                "join",
                "leave",
                "message",
                "button_click",
                "custom"
              ]
            },
            "triggerText": {
              "type": "string"
            },
            "userActionType": {
              "type": "string",
              "enum": [
                "message",
                "command",
                "button",
                "media"
              ]
            },
            "actionTag": {
              "type": "string"
            },
            "actionMessage": {
              "type": "string"
            },
            "silentAction": {
              "type": "boolean"
            },
            "mimeType": {
              "type": "string"
            },
            "stickerSetName": {
              "type": "string"
            },
            "fileName": {
              "type": "string"
            },
            "city": {
              "type": "string"
            },
            "country": {
              "type": "string"
            },
            "enableTextInput": {
              "type": "boolean"
            },
            "enablePhotoInput": {
              "type": "boolean"
            },
            "enableVideoInput": {
              "type": "boolean"
            },
            "enableAudioInput": {
              "type": "boolean"
            },
            "enableDocumentInput": {
              "type": "boolean"
            },
            "photoInputVariable": {
              "type": "string"
            },
            "videoInputVariable": {
              "type": "string"
            },
            "audioInputVariable": {
              "type": "string"
            },
            "documentInputVariable": {
              "type": "string"
            },
            "name": {
              "type": "string"
            },
            "label": {
              "type": "string"
            },
            "checkmarkSymbol": {
              "type": "string"
            },
            "multiSelectCheckmark": {
              "type": "string"
            },
            "radioSelectedSymbol": {
              "type": "string"
            },
            "radioUnselectedSymbol": {
              "type": "string"
            },
            "duration": {
              "type": "number"
            },
            "muteDuration": {
              "type": "number"
            },
            "reason": {
              "type": "string"
            },
            "canChangeInfo": {
              "type": "boolean"
            },
            "canDeleteMessages": {
              "type": "boolean"
            },
            "canBanUsers": {
              "type": "boolean"
            },
            "canInviteUsers": {
              "type": "boolean"
            },
            "canPinMessages": {
              "type": "boolean"
            },
            "canAddAdmins": {
              "type": "boolean"
            },
            "canRestrictMembers": {
              "type": "boolean"
            },
            "canPromoteMembers": {
              "type": "boolean"
            },
            "canManageVideoChats": {
              "type": "boolean"
            },
            "canManageTopics": {
              "type": "boolean"
            },
            "isAnonymous": {
              "type": "boolean"
            },
            "canManageChat": {
              "type": "boolean"
            },
            "canPostMessages": {
              "type": "boolean"
            },
            "canEditMessages": {
              "type": "boolean"
            },
            "canManageDirectMessages": {
              "type": "boolean"
            },
            "canManageTags": {
              "type": "boolean"
            },
            "canSendWelcomeMessages": {
              "type": "boolean"
            },
            "canSendMessages": {
              "type": "boolean"
            },
            "canSendAudios": {
              "type": "boolean"
            },
            "canSendDocuments": {
              "type": "boolean"
            },
            "canSendPhotos": {
              "type": "boolean"
            },
            "canSendVideos": {
              "type": "boolean"
            },
            "canSendVideoNotes": {
              "type": "boolean"
            },
            "canSendVoiceNotes": {
              "type": "boolean"
            },
            "canReactToMessages": {
              "type": "boolean"
            },
            "canSendPolls": {
              "type": "boolean"
            },
            "canSendOtherMessages": {
              "type": "boolean"
            },
            "canAddWebPagePreviews": {
              "type": "boolean"
            },
            "canChangeGroupInfo": {
              "type": "boolean"
            },
            "canInviteUsers2": {
              "type": "boolean"
            },
            "canPinMessages2": {
              "type": "boolean"
            },
            "untilDate": {
              "type": "number"
            },
            "adminTargetUserId": {
              "type": "string"
            },
            "adminUserIdSource": {
              "type": "string",
              "enum": [
                "manual",
                "variable",
                "last_message"
              ]
            },
            "adminUserVariableName": {
              "type": "string"
            },
            "can_manage_chat": {
              "type": "boolean"
            },
            "can_post_messages": {
              "type": "boolean"
            },
            "can_edit_messages": {
              "type": "boolean"
            },
            "can_delete_messages": {
              "type": "boolean"
            },
            "can_post_stories": {
              "type": "boolean"
            },
            "can_edit_stories": {
              "type": "boolean"
            },
            "can_delete_stories": {
              "type": "boolean"
            },
            "can_manage_video_chats": {
              "type": "boolean"
            },
            "can_restrict_members": {
              "type": "boolean"
            },
            "can_promote_members": {
              "type": "boolean"
            },
            "can_change_info": {
              "type": "boolean"
            },
            "can_invite_users": {
              "type": "boolean"
            },
            "can_pin_messages": {
              "type": "boolean"
            },
            "can_manage_topics": {
              "type": "boolean"
            },
            "is_anonymous": {
              "type": "boolean"
            },
            "can_manage_direct_messages": {
              "type": "boolean"
            },
            "can_manage_tags": {
              "type": "boolean"
            },
            "can_send_welcome_messages": {
              "type": "boolean"
            },
            "adminChatId": {
              "type": "string"
            },
            "adminChatIdSource": {
              "type": "string",
              "enum": [
                "manual",
                "variable",
                "current_chat"
              ]
            },
            "adminChatVariableName": {
              "type": "string"
            },
            "attachedMedia": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "sendAsGifUrls": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "text": {
              "type": "string"
            },
            "action": {
              "type": "string"
            },
            "waitForTextInput": {
              "type": "boolean"
            },
            "broadcastApiType": {
              "type": "string",
              "enum": [
                "bot",
                "client"
              ]
            },
            "broadcastTargetNode": {
              "type": "string"
            },
            "enableBroadcast": {
              "type": "boolean"
            },
            "enableConfirmation": {
              "type": "boolean"
            },
            "confirmationText": {
              "type": "string"
            },
            "successMessage": {
              "type": "string"
            },
            "errorMessage": {
              "type": "string"
            },
            "sessionName": {
              "type": "string"
            },
            "sessionCreated": {
              "type": "boolean"
            },
            "textSynonyms": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "textMatchType": {
              "type": "string",
              "enum": [
                "exact",
                "contains"
              ]
            },
            "callbackData": {
              "type": "string"
            },
            "matchType": {
              "type": "string",
              "enum": [
                "exact",
                "startswith"
              ]
            },
            "callbackParseTemplate": {
              "type": "string"
            },
            "callbackSaveVariables": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "templateVar": {
                    "type": "string"
                  },
                  "saveAs": {
                    "type": "string"
                  }
                },
                "required": [
                  "templateVar",
                  "saveAs"
                ]
              }
            },
            "variable": {
              "type": "string"
            },
            "forumChatId": {
              "type": "string"
            },
            "forumChatIdSource": {
              "type": "string",
              "enum": [
                "manual",
                "variable"
              ]
            },
            "forumChatVariableName": {
              "type": "string"
            },
            "topicName": {
              "type": "string"
            },
            "topicIconColor": {
              "type": "string"
            },
            "saveThreadIdTo": {
              "type": "string"
            },
            "saveMessageIdTo": {
              "type": "string"
            },
            "saveBotIdTo": {
              "type": "string"
            },
            "saveBotUsernameTo": {
              "type": "string"
            },
            "saveBotNameTo": {
              "type": "string"
            },
            "saveCreatorIdTo": {
              "type": "string"
            },
            "saveCreatorUsernameTo": {
              "type": "string"
            },
            "filterByUserId": {
              "type": "string"
            },
            "skipIfExists": {
              "type": "boolean"
            },
            "imtChatTypeFilter": {
              "type": "string",
              "enum": [
                "any",
                "private",
                "group"
              ]
            },
            "imtGroupChatId": {
              "type": "string"
            },
            "imtGroupChatIdSource": {
              "type": "string",
              "enum": [
                "manual",
                "variable"
              ]
            },
            "imtStopOnFlag": {
              "type": "boolean"
            },
            "groupChatId": {
              "type": "string"
            },
            "groupChatIdSource": {
              "type": "string",
              "enum": [
                "manual",
                "variable"
              ]
            },
            "groupChatVariableName": {
              "type": "string"
            },
            "threadIdVariable": {
              "type": "string"
            },
            "resolvedUserIdVariable": {
              "type": "string"
            },
            "memberEventType": {
              "type": "string",
              "enum": [
                "join",
                "leave",
                "both"
              ]
            },
            "saveJoinedUserIdTo": {
              "type": "string"
            },
            "saveJoinedUsernameTo": {
              "type": "string"
            },
            "saveLeftUserIdTo": {
              "type": "string"
            },
            "saveLeftUsernameTo": {
              "type": "string"
            },
            "branches": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string"
                  },
                  "label": {
                    "default": "",
                    "type": "string"
                  },
                  "operator": {
                    "type": "string",
                    "enum": [
                      "filled",
                      "empty",
                      "equals",
                      "not_equals",
                      "contains",
                      "not_contains",
                      "starts_with",
                      "ends_with",
                      "matches_regex",
                      "greater_than",
                      "less_than",
                      "between",
                      "is_even",
                      "is_odd",
                      "divisible_by",
                      "else",
                      "is_private",
                      "is_group",
                      "is_channel",
                      "is_admin",
                      "is_premium",
                      "is_bot",
                      "is_subscribed",
                      "is_not_subscribed"
                    ]
                  },
                  "value": {
                    "type": "string"
                  },
                  "value2": {
                    "type": "string"
                  },
                  "valueRegex": {
                    "type": "string"
                  },
                  "target": {
                    "type": "string"
                  },
                  "subscriptionMode": {
                    "type": "string",
                    "enum": [
                      "all",
                      "any"
                    ]
                  }
                },
                "required": [
                  "id",
                  "operator",
                  "value"
                ]
              }
            },
            "parallelBranches": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string"
                  },
                  "label": {
                    "default": "",
                    "type": "string"
                  },
                  "target": {
                    "type": "string"
                  },
                  "onErrorTarget": {
                    "type": "string"
                  }
                },
                "required": [
                  "id"
                ]
              }
            },
            "maxConcurrent": {
              "type": "number"
            },
            "awaitAll": {
              "type": "boolean"
            },
            "skipIfRunning": {
              "type": "boolean"
            },
            "counterKey": {
              "type": "string"
            },
            "windowSeconds": {
              "type": "string"
            },
            "messageSendRecipients": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string"
                  },
                  "type": {
                    "default": "user",
                    "type": "string",
                    "enum": [
                      "user",
                      "chat_id",
                      "admin_ids"
                    ]
                  },
                  "chatId": {
                    "type": "string"
                  },
                  "threadId": {
                    "type": "string"
                  },
                  "isGroup": {
                    "default": false,
                    "type": "boolean"
                  },
                  "botToken": {
                    "type": "string"
                  }
                },
                "required": [
                  "id"
                ]
              }
            },
            "messageSendTarget": {
              "type": "string"
            },
            "messageSendChatId": {
              "type": "string"
            },
            "messageSendThreadId": {
              "type": "string"
            },
            "httpRequestUrl": {
              "type": "string"
            },
            "httpRequestRoutingMode": {
              "type": "string",
              "enum": [
                "after_request",
                "success_error"
              ]
            },
            "httpRequestErrorTarget": {
              "type": "string"
            },
            "httpRequestPathTemplate": {
              "type": "string",
              "pattern": "^(?!\\s*[a-z][a-z\\d+.-]*:)[^?#\\\\\\u0000-\\u001f\\u007f]*$"
            },
            "httpRequestPathTokenVariable": {
              "type": "string"
            },
            "httpRequestPathValues": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "name": {
                    "type": "string",
                    "minLength": 1
                  },
                  "value": {
                    "type": "string"
                  }
                },
                "required": [
                  "name",
                  "value"
                ]
              }
            },
            "httpRequestMethod": {
              "type": "string",
              "enum": [
                "GET",
                "POST",
                "PUT",
                "PATCH",
                "DELETE",
                "HEAD",
                "OPTIONS",
                "TRACE"
              ]
            },
            "httpRequestPreviewParameter": {
              "type": "string"
            },
            "httpRequestOmittedParameters": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "in": {
                    "type": "string",
                    "enum": [
                      "query",
                      "header"
                    ]
                  },
                  "name": {
                    "type": "string",
                    "minLength": 1
                  },
                  "index": {
                    "type": "integer",
                    "minimum": 0,
                    "maximum": 9007199254740991
                  }
                },
                "required": [
                  "in",
                  "name"
                ]
              }
            },
            "httpCollectionOperation": {
              "type": "object",
              "properties": {
                "collectionId": {
                  "type": "string",
                  "format": "uuid",
                  "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$"
                },
                "collectionTitle": {
                  "type": "string",
                  "minLength": 1
                },
                "method": {
                  "type": "string",
                  "enum": [
                    "GET",
                    "POST",
                    "PUT",
                    "PATCH",
                    "DELETE",
                    "HEAD",
                    "OPTIONS",
                    "TRACE"
                  ]
                },
                "path": {
                  "type": "string",
                  "allOf": [
                    {
                      "type": "string",
                      "pattern": "^\\/.*"
                    },
                    {
                      "type": "string",
                      "pattern": "^[^?#]+$"
                    }
                  ]
                },
                "operationId": {
                  "type": "string"
                },
                "summary": {
                  "type": "string"
                },
                "optionalParameters": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "name": {
                        "type": "string",
                        "minLength": 1
                      },
                      "in": {
                        "type": "string",
                        "enum": [
                          "query",
                          "header"
                        ]
                      }
                    },
                    "required": [
                      "name",
                      "in"
                    ]
                  }
                },
                "queryParameterHints": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "name": {
                        "type": "string",
                        "minLength": 1
                      },
                      "title": {
                        "type": "string"
                      },
                      "sensitive": {
                        "type": "boolean"
                      }
                    },
                    "required": [
                      "name"
                    ]
                  }
                },
                "cardParameters": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "name": {
                        "type": "string",
                        "minLength": 1
                      },
                      "title": {
                        "type": "string"
                      },
                      "type": {
                        "type": "string",
                        "enum": [
                          "integer",
                          "number",
                          "boolean"
                        ]
                      }
                    },
                    "required": [
                      "name",
                      "type"
                    ]
                  }
                }
              },
              "required": [
                "collectionTitle",
                "method",
                "path"
              ]
            },
            "httpRequestHeaders": {
              "type": "string"
            },
            "httpRequestBody": {
              "type": "string"
            },
            "httpRequestTimeout": {
              "type": "number"
            },
            "httpRequestResponseVariable": {
              "type": "string"
            },
            "httpRequestResponseJsonPath": {
              "type": "string"
            },
            "httpRequestResponseExtractTo": {
              "type": "string"
            },
            "httpRequestStatusVariable": {
              "type": "string"
            },
            "botIdSource": {
              "type": "string"
            },
            "botIdVariable": {
              "type": "string"
            },
            "botIdManual": {
              "type": "string"
            },
            "saveTokenTo": {
              "type": "string"
            },
            "saveErrorTo": {
              "type": "string"
            },
            "httpRequestQueryParams": {
              "type": "string"
            },
            "httpRequestBodyFormat": {
              "type": "string",
              "enum": [
                "json",
                "form-urlencoded",
                "raw"
              ]
            },
            "httpRequestAuthType": {
              "type": "string",
              "enum": [
                "none",
                "basic",
                "bearer",
                "header",
                "query"
              ]
            },
            "httpRequestAuthBearerToken": {
              "type": "string"
            },
            "httpRequestAuthBasicUsername": {
              "type": "string"
            },
            "httpRequestAuthBasicPassword": {
              "type": "string"
            },
            "httpRequestAuthHeaderName": {
              "type": "string"
            },
            "httpRequestAuthHeaderValue": {
              "type": "string"
            },
            "httpRequestAuthQueryName": {
              "type": "string"
            },
            "httpRequestAuthQueryValue": {
              "type": "string"
            },
            "httpRequestResponseFormat": {
              "type": "string",
              "enum": [
                "autodetect",
                "json",
                "text",
                "file"
              ]
            },
            "httpRequestIgnoreHttpErrors": {
              "type": "boolean"
            },
            "httpRequestIgnoreSsl": {
              "type": "boolean"
            },
            "httpRequestFollowRedirects": {
              "type": "boolean"
            },
            "httpRequestEnablePagination": {
              "type": "boolean"
            },
            "httpRequestPaginationMode": {
              "type": "string",
              "enum": [
                "interactive",
                "fetch_all"
              ]
            },
            "httpRequestPaginationOffsetVar": {
              "type": "string"
            },
            "httpRequestPaginationTotalField": {
              "type": "string"
            },
            "httpRequestPaginationItemsField": {
              "type": "string"
            },
            "httpRequestPaginationLimit": {
              "type": "number"
            },
            "httpRequestPaginationMaxPages": {
              "type": "number"
            },
            "httpRequestBatchEnabled": {
              "type": "boolean"
            },
            "httpRequestBatchSource": {
              "type": "string"
            },
            "httpRequestBatchItemVar": {
              "type": "string"
            },
            "httpRequestBatchResultVariable": {
              "type": "string"
            },
            "httpRequestBatchResultFields": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "key": {
                    "type": "string"
                  },
                  "value": {
                    "type": "string"
                  }
                },
                "required": [
                  "key",
                  "value"
                ]
              }
            },
            "attachedMediaThumbnails": {
              "type": "object",
              "propertyNames": {
                "type": "string"
              },
              "additionalProperties": {
                "type": "string"
              }
            },
            "query": {
              "type": "string"
            },
            "connectionSource": {
              "type": "string",
              "enum": [
                "builtin",
                "env",
                "custom"
              ]
            },
            "connectionEnvVar": {
              "type": "string"
            },
            "connectionString": {
              "type": "string"
            },
            "saveResultTo": {
              "type": "string"
            },
            "tableName": {
              "type": "string"
            },
            "operation": {
              "type": "string"
            },
            "where": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "column": {
                    "type": "string"
                  },
                  "operator": {
                    "type": "string"
                  },
                  "value": {
                    "type": "string"
                  }
                },
                "required": [
                  "column",
                  "value"
                ]
              }
            },
            "updates": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "column": {
                    "type": "string"
                  },
                  "op": {
                    "type": "string"
                  },
                  "value": {
                    "type": "string"
                  }
                },
                "required": [
                  "column",
                  "op",
                  "value"
                ]
              }
            },
            "returnColumns": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "orderBy": {
              "type": "string"
            },
            "orderDirection": {
              "type": "string"
            },
            "limit": {
              "type": "number"
            },
            "offset": {
              "type": "number"
            },
            "aggregateColumn": {
              "type": "string"
            },
            "row": {
              "type": "object",
              "propertyNames": {
                "type": "string"
              },
              "additionalProperties": {
                "type": "string"
              }
            },
            "key": {
              "type": "string"
            },
            "onConflict": {
              "default": "ignore",
              "type": "string",
              "enum": [
                "ignore",
                "update",
                "merge",
                "patch"
              ]
            },
            "returnInsertedId": {
              "type": "boolean"
            },
            "resultFormat": {
              "type": "string",
              "enum": [
                "json",
                "text",
                "first_row",
                "affected",
                "all_rows",
                "scalar",
                "count",
                "random_row"
              ]
            },
            "textTemplate": {
              "type": "string"
            },
            "assignments": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string"
                  },
                  "variable": {
                    "type": "string"
                  },
                  "value": {
                    "type": "string"
                  },
                  "mode": {
                    "default": "text",
                    "type": "string",
                    "enum": [
                      "text",
                      "expression",
                      "lookup",
                      "str_replace",
                      "json_push",
                      "json_format",
                      "random",
                      "random_item",
                      "array_item",
                      "timestamp",
                      "format_duration",
                      "format_number",
                      "regex_extract",
                      "extract_number",
                      "split_get",
                      "json_get",
                      "substring",
                      "conditional",
                      "lowercase",
                      "uppercase",
                      "trim",
                      "length",
                      "array_concat"
                    ]
                  },
                  "lookupTable": {
                    "default": "",
                    "type": "string"
                  },
                  "lookupField": {
                    "default": "",
                    "type": "string"
                  },
                  "lookupWhere": {
                    "default": [],
                    "type": "array",
                    "items": {
                      "type": "object",
                      "properties": {
                        "field": {
                          "type": "string"
                        },
                        "value": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "field",
                        "value"
                      ]
                    }
                  },
                  "replaceWith": {
                    "default": "",
                    "type": "string"
                  },
                  "pattern": {
                    "default": "",
                    "type": "string"
                  },
                  "regexGroup": {
                    "default": "0",
                    "type": "string"
                  },
                  "maxValue": {
                    "default": "",
                    "type": "string"
                  },
                  "separator": {
                    "default": "",
                    "type": "string"
                  },
                  "jsonPath": {
                    "default": "",
                    "type": "string"
                  },
                  "startIndex": {
                    "default": "0",
                    "type": "string"
                  },
                  "endIndex": {
                    "default": "",
                    "type": "string"
                  },
                  "conditionVariable": {
                    "default": "",
                    "type": "string"
                  },
                  "conditionOperator": {
                    "default": "equals",
                    "type": "string"
                  },
                  "conditionValue": {
                    "default": "",
                    "type": "string"
                  },
                  "trueValue": {
                    "default": "",
                    "type": "string"
                  },
                  "falseValue": {
                    "default": "",
                    "type": "string"
                  },
                  "concatWith": {
                    "default": "",
                    "type": "string"
                  },
                  "skipIfEmpty": {
                    "default": "",
                    "type": "string"
                  },
                  "persistToDb": {
                    "default": true,
                    "type": "boolean"
                  }
                },
                "required": [
                  "id",
                  "variable",
                  "value"
                ]
              }
            },
            "convertFileMode": {
              "type": "string",
              "enum": [
                "toFile"
              ]
            },
            "convertFileInputVariable": {
              "type": "string"
            },
            "convertFileFormat": {
              "type": "string",
              "enum": [
                "csv",
                "json"
              ]
            },
            "convertFileFileName": {
              "type": "string"
            },
            "convertFileCsvDelimiter": {
              "type": "string"
            },
            "convertFileIncludeHeaderRow": {
              "type": "boolean"
            },
            "convertFileOutputVariable": {
              "type": "string"
            },
            "code": {
              "type": "string"
            },
            "apiMethod": {
              "type": "string",
              "enum": [
                "GET",
                "POST",
                "PUT",
                "PATCH",
                "DELETE"
              ]
            },
            "apiPath": {
              "type": "string"
            },
            "apiSecretToken": {
              "type": "string"
            },
            "apiSaveBodyTo": {
              "type": "string"
            },
            "apiSaveQueryTo": {
              "type": "string"
            },
            "apiSaveHeadersTo": {
              "type": "string"
            },
            "apiParseJson": {
              "type": "boolean"
            },
            "apiResponseStatusCode": {
              "type": "number"
            },
            "apiResponseBody": {
              "type": "string"
            },
            "apiResponseContentType": {
              "type": "string",
              "enum": [
                "application/json",
                "text/plain",
                "text/html"
              ]
            },
            "apiResponseHeaders": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "key": {
                    "type": "string"
                  },
                  "value": {
                    "type": "string"
                  }
                },
                "required": [
                  "key",
                  "value"
                ]
              }
            },
            "invoiceTitle": {
              "type": "string"
            },
            "invoiceDescription": {
              "type": "string"
            },
            "invoiceAmount": {
              "type": "string"
            },
            "invoicePrices": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string"
                  },
                  "label": {
                    "type": "string"
                  },
                  "amount": {
                    "type": "string"
                  }
                },
                "required": [
                  "id",
                  "label",
                  "amount"
                ]
              }
            },
            "invoiceCurrency": {
              "type": "string"
            },
            "invoiceProviderSource": {
              "type": "string"
            },
            "invoiceProviderToken": {
              "type": "string"
            },
            "invoiceProviderTokenEnv": {
              "type": "string"
            },
            "invoiceNeedName": {
              "type": "boolean"
            },
            "invoiceNeedEmail": {
              "type": "boolean"
            },
            "invoiceNeedPhone": {
              "type": "boolean"
            },
            "invoiceNeedShipping": {
              "type": "boolean"
            },
            "invoiceIsFlexible": {
              "type": "boolean"
            },
            "invoiceSendPhoneToProvider": {
              "type": "boolean"
            },
            "invoiceSendEmailToProvider": {
              "type": "boolean"
            },
            "invoiceProtectContent": {
              "type": "boolean"
            },
            "invoiceMaxTipAmount": {
              "type": "string"
            },
            "invoiceSuggestedTipAmounts": {
              "type": "string"
            },
            "invoiceProviderData": {
              "type": "string"
            },
            "invoiceStartParameter": {
              "type": "string"
            },
            "invoiceSubscription": {
              "type": "boolean"
            },
            "invoicePhotoUrl": {
              "type": "string"
            },
            "invoicePhotoSize": {
              "type": "string"
            },
            "invoicePhotoWidth": {
              "type": "string"
            },
            "invoicePhotoHeight": {
              "type": "string"
            },
            "invoiceMessageThreadId": {
              "type": "string"
            },
            "invoiceDirectMessagesTopicId": {
              "type": "string"
            },
            "invoiceDisableNotification": {
              "type": "boolean"
            },
            "invoiceReplyToMessageId": {
              "type": "string"
            },
            "invoiceMessageEffectId": {
              "type": "string"
            },
            "invoiceAllowPaidBroadcast": {
              "type": "boolean"
            },
            "invoiceSuggestedPostParams": {
              "type": "string"
            },
            "invoicePayload": {
              "type": "string"
            },
            "savePaymentAmountTo": {
              "type": "string"
            },
            "savePaymentChargeIdTo": {
              "type": "string"
            },
            "saveOrderNameTo": {
              "type": "string"
            },
            "saveOrderEmailTo": {
              "type": "string"
            },
            "saveOrderPhoneTo": {
              "type": "string"
            },
            "saveInvoiceLinkTo": {
              "type": "string"
            },
            "afterPaymentTo": {
              "type": "string"
            },
            "preCheckoutMode": {
              "type": "string"
            },
            "preCheckoutVariable": {
              "type": "string"
            },
            "preCheckoutOperator": {
              "type": "string"
            },
            "preCheckoutValue": {
              "type": "string"
            },
            "preCheckoutValue2": {
              "type": "string"
            },
            "preCheckoutErrorMessage": {
              "type": "string"
            },
            "refundUserSource": {
              "type": "string"
            },
            "refundUserId": {
              "type": "string"
            },
            "refundChargeId": {
              "type": "string"
            },
            "refundMsgEmpty": {
              "type": "string"
            },
            "refundMsgNotFound": {
              "type": "string"
            },
            "refundMsgAlreadyRefunded": {
              "type": "string"
            },
            "refundEmptyTarget": {
              "type": "string"
            },
            "refundNotFoundTarget": {
              "type": "string"
            },
            "refundAlreadyRefundedTarget": {
              "type": "string"
            },
            "subscriptionUserSource": {
              "type": "string"
            },
            "subscriptionUserId": {
              "type": "string"
            },
            "subscriptionChargeId": {
              "type": "string"
            },
            "subscriptionAction": {
              "type": "string"
            },
            "subscriptionMsgEmpty": {
              "type": "string"
            },
            "subscriptionMsgError": {
              "type": "string"
            },
            "subscriptionEmptyTarget": {
              "type": "string"
            },
            "subscriptionErrorTarget": {
              "type": "string"
            },
            "saveStarBalanceTo": {
              "type": "string"
            },
            "balanceMsgError": {
              "type": "string"
            },
            "balanceErrorTarget": {
              "type": "string"
            }
          },
          "additionalProperties": {}
        }
      },
      "additionalProperties": false,
      "description": "Только изменяемые поля: position, data, type"
    },
    "sheet_id": {
      "description": "ID листа (иначе автопоиск по всем листам)",
      "type": "string"
    }
  },
  "required": [
    "project_json",
    "node_id",
    "patch"
  ]
}
```

## Эффект

```json
{
  "section": "scenario",
  "effect": "prepare",
  "completionMode": "immediate",
  "destructive": false,
  "runtimeApply": "not_applicable"
}
```

## Пример вызова

Безопасный универсальный пример не сгенерирован. Используйте точную схему и данные пользователя; секреты в документацию не подставляются.

## Ответ и ошибки

Прежний text content сохранён. Метаданные `_meta.botcraft` различают prepared/read/saved/pending/partial/unknown/error/unverified. Только `persistence.confirmed=true` подтверждает сохранение. Неизвестный исход требует чтения состояния до повтора; live-доставка и применение ботом проверяются отдельно.

### Схема результата

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "data": {
      "anyOf": [
        {},
        {
          "type": "null"
        }
      ]
    },
    "execution": {
      "type": "object",
      "properties": {
        "section": {
          "type": "string"
        },
        "effect": {
          "type": "string",
          "enum": [
            "read",
            "prepare",
            "write",
            "file",
            "external",
            "unknown"
          ]
        },
        "destructive": {
          "type": "boolean"
        },
        "runtimeApply": {
          "type": "string",
          "enum": [
            "not_applicable",
            "separate"
          ]
        },
        "completionMode": {
          "type": "string",
          "enum": [
            "immediate",
            "job"
          ]
        },
        "pollAction": {
          "type": "string"
        },
        "outcome": {
          "type": "string",
          "enum": [
            "prepared",
            "read",
            "saved",
            "pending",
            "partial",
            "unknown",
            "error",
            "unverified",
            "file_result"
          ]
        },
        "persistence": {
          "type": "object",
          "properties": {
            "confirmed": {
              "type": "boolean"
            },
            "projectId": {
              "type": "integer",
              "exclusiveMinimum": 0,
              "maximum": 9007199254740991
            },
            "revision": {
              "type": "integer",
              "minimum": 0,
              "maximum": 9007199254740991
            }
          },
          "required": [
            "confirmed"
          ],
          "additionalProperties": false
        },
        "sideEffects": {
          "type": "object",
          "propertyNames": {
            "type": "string"
          },
          "additionalProperties": {}
        }
      },
      "required": [
        "section",
        "effect",
        "destructive",
        "runtimeApply",
        "completionMode",
        "outcome",
        "persistence"
      ],
      "additionalProperties": false
    }
  },
  "required": [
    "data",
    "execution"
  ],
  "additionalProperties": false
}
```

## Ограничения и безопасность

Изучите describe_actions, проверьте реальные ID и права проекта. Для разрушительных и внешних действий требуется явное намерение пользователя. Для повторов сохраняйте requestId, если он объявлен. Отсутствие ошибки транспорта не доказывает сохранение.
