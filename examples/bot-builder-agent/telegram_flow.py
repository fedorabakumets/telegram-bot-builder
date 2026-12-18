"""@fileoverview Команды, фильтрация входящих событий и статические экраны Telegram."""
from graph import sheet, add, code, condition
from tg_steps.events import EVENT, GATE
from tg_steps.routes import ROUTE
from tg_steps.preflight import PREFLIGHT, MODEL_READY

COMMANDS = {
    "start": "Начало и меню", "help": "Что умеет бот", "token": "Сохранить MCP-токен",
    "status": "Статус подключения", "projects": "Список проектов", "bots": "Боты активного проекта",
    "reset": "Очистить диалог", "logout": "Отключить доступ", "servers": "MCP-серверы чата",
    "cancel": "Отменить ввод", "settings": "Настройки агента", "model": "Выбрать модель",
}

LABELS = {
    "task": "💬 Новая задача", "projects": "📁 Проекты", "bots": "🤖 Боты",
    "account": "⚙️ Подключение", "servers": "🔌 Серверы", "token": "🔑 Подключить вручную",
    "status": "📊 Статус", "reset": "🧹 Очистить диалог", "logout": "🚪 Отключить доступ",
    "back": "⬅️ Назад", "cancel": "❌ Отмена", "create": "➕ Создать", "active": "📁 Активные",
    "archive": "📦 Архив", "connect": "➕ Подключить", "settings": "⚙️ Настройки",
}
LEGACY = {"💬 Задача": "task", "⚙️ Аккаунт": "account", "🔑 MCP-токен": "token",
          "🧹 Сбросить диалог": "reset", "🚪 Выйти": "logout"}
SCREENS = {
    "main": [["task"], ["projects", "bots"], ["account"]],
    "account": [["servers"], ["token"], ["status", "settings"], ["reset"], ["logout"], ["back"]],
    "projects": [["create"], ["active", "archive"], ["back"]],
    "bots": [["connect"], ["back"]], "wait": [["cancel"]],
}


def _keyboard(name, rows):
    """Связывает редактируемые кнопки экранов с общим обработчиком нажатий."""
    buttons = [dict(id="tg_" + name + "_" + item, text=LABELS[item], action="goto",
                    customCallbackData="nav:" + item, target="tg_callback", hideAfterClick=False, skipDataCollection=True)
               for row in rows for item in row]
    layout = dict(columns=2, autoLayout=False, rows=[
        dict(buttonIds=["tg_" + name + "_" + item for item in row]) for row in rows])
    add("tg_keys_" + name, "keyboard", dict(keyboardType="inline", buttons=buttons, keyboardLayout=layout))


def _screen(name, text, menu):
    """Показывает статический экран с общей клавиатурой и сохраняет состояние."""
    add("tg_" + name, "message", dict(messageText=text, keyboardNodeId="tg_keys_" + menu), "storage_save")


def register():
    """Подключает входящие события, распределение по подсистемам и экраны."""
    event = EVENT.replace("KNOWN_COMMANDS", repr(tuple(COMMANDS)))
    sheet("01 — Команды Telegram")
    for command, description in COMMANDS.items():
        add("tg_cmd_" + command, "command_trigger", dict(command="/" + command, description=description,
                                                          showInMenu=True), "tg_command")
    code("tg_command", event.replace("IS_CALLBACK", "False").replace("IS_MIDDLEWARE", "False"), "tg_gate")
    sheet("04 — Входящие сообщения")
    add("tg_incoming", "incoming_message_trigger", dict(imtChatTypeFilter="any", imtStopOnFlag=True), "tg_read")
    code("tg_read", event.replace("IS_CALLBACK", "False").replace("IS_MIDDLEWARE", "True"), "tg_gate")
    # До входа в блокировку code триггер записывает сигнал только для нажавшего пользователя.
    add("tg_cb_stop", "callback_trigger", dict(callbackData="run:stop:", matchType="startswith",
        callbackParseTemplate="run:stop:{nonce}",
        callbackSaveVariables=[dict(templateVar="nonce", saveAs="agent_stop_id")]), "tg_end")
    for prefix in ("nav:", "menu", "yes:", "no:", "p:", "b:", "s:", "run:"):
        add("tg_cb_" + prefix.rstrip(":"), "callback_trigger",
            dict(callbackData=prefix, matchType="startswith"), "tg_callback")
    code("tg_callback", event.replace("IS_CALLBACK", "True").replace("IS_MIDDLEWARE", "False"), "tg_gate")
    condition("tg_gate", "tg_event", {"accept": "tg_preflight"}, "tg_end")
    code("tg_end", "# Обработано без нового запроса или передано обычной команде.\npass")
    labels = {label: item for item, label in LABELS.items()} | LEGACY
    code("tg_route", "_labels = " + repr(labels) + "\n" + ROUTE, "tg_dispatch")
    condition("tg_dispatch", "tg_destination", {
        "start": "tg_start", "help": "tg_help", "main": "tg_main", "account": "tg_account",
        "projects_menu": "tg_projects_menu", "bots_menu": "tg_bots_menu", "wait": "tg_wait",
        "task": "tg_task", "task_group": "tg_task_group", "projects": "projects_start",
        "servers": "servers_start", "storage": "storage_action", "confirm": "mcp_confirm",
        "logout": "tg_logout", "files": "tg_model_check",
    }, "agent_reply")
    sheet("18 — Проверка настроек")
    code("tg_preflight", PREFLIGHT, "tg_config_ready")
    condition("tg_config_ready", "agent_config", {"ready": "storage_load"}, "tg_end")
    code("tg_model_check", MODEL_READY, "tg_model_ready")
    condition("tg_model_ready", "agent_model_ready", {"ready": "files_start"}, "agent_reply")
    sheet("01 — Главное меню и справка")
    for name, rows in SCREENS.items():
        _keyboard(name, rows)
    _screen("start", "Помогу собрать вашего бота 🤖\n\nОпишите, что он должен делать, или выберите существующий проект.\n\nНапример: «Создай бота для записи клиентов: услуга, дата и телефон».\n\nНапишите задачу прямо сюда — начнём.", "main")
    _screen("help", "Что можно сделать\n\n💬 Новая задача — опишите бота или нужные изменения.\n📁 /projects — выберите существующий проект или создайте новый.\n🤖 /bots — управляйте ботами проекта.\n\nВ группе начните со слова «агент», упомяните бота или ответьте на его сообщение. Ответ виден участникам. Секреты присылайте только в личке.\n\n/status — состояние подключения\n/token — ручное подключение\n/servers — MCP-серверы\n/settings — настройки\n/model — модель\n/reset — очистить диалог\n/cancel — отменить ввод\n/logout — отключить доступ", "main")
    _screen("main", "Главное меню", "main")
    _screen("account", "Подключение ⚙️\n\n«Статус» покажет, как подключён конструктор. Очистка диалога сохраняет доступ. Автоматический доступ после отключения можно восстановить во вкладке «Агент».", "account")
    _screen("projects_menu", "Проекты", "projects")
    _screen("bots_menu", "Боты проекта", "bots")
    _screen("wait", "Ожидаю ввод.", "wait")
    _screen("task", "Опишите, какого бота собрать или что изменить.", "main")
    _screen("task_group", "Начните сообщение со слова «агент», ответьте на сообщение бота или упомяните его.", "main")
    sheet("11 — Подтверждение отключения")
    code("tg_logout", GATE, "agent_reply")
