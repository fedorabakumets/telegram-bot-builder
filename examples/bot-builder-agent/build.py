"""@fileoverview Сборка автономного визуального проекта без включения локальных секретов."""
import json
from pathlib import Path
from collections import Counter
import graph
import telegram_flow, projects, reply, storage_flow, mcp_flow, oauth_flow, extras, ai

ROOT = Path(__file__).parent


def assemble():
    """Собирает все листы, проверяет переходы и достижимость узлов до экспорта."""
    graph.reset()
    graph.sheet("00 — О проекте")
    notes = [
        ("Запуск", "Укажите токен Telegram в конструкторе. Задайте OPENROUTER_API_KEY в окружении, включите базу пользователей и запустите бота. В личном чате отправьте /start."),
        ("Подключение", "Откройте /servers или /token. Доступ к конструктору берётся во вкладке «Агент». Никогда не вставляйте секреты в код узлов и промпты."),
        ("Модель", "Команда /model меняет модель. Промпты доступны на листе 19. Листы 05–07 формируют контекст, отправляют запрос и обрабатывают ответ."),
        ("Инструменты", "Листы 08–11 отвечают за MCP и подтверждения. До подключения проверяйте адрес и права сервера. Для остановки задачи используйте кнопку под статусом."),
        ("Проекты и боты", "Откройте /projects и выберите проект. На листах 12–13 доступны команды управления. Для подключения своего бота нажмите /bots."),
        ("Память", "Лист 14 хранит состояние в agent_state и agent_history. /reset очищает диалог. Для восстановления токенов после перезапуска нужен AGENT_STORAGE_KEY."),
    ]
    for i, (title, text) in enumerate(notes):
        graph.add(f"intro_{i}", "comment", dict(title=title, messageText=text, commentColor="yellow"))
    for module in (telegram_flow, storage_flow, ai, mcp_flow, oauth_flow, projects, extras, reply):
        module.register()
    missing = graph.unreachable()
    if missing:
        raise ValueError(f"Недоступные узлы: {missing}")
    project = graph.build()
    project["sheets"].sort(key=lambda s: s["name"])
    return project


if __name__ == "__main__":
    result = assemble()
    nodes = [node for page in result["sheets"] for node in page["nodes"]]
    (ROOT / "project.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(len(result["sheets"]), len(nodes), Counter(n["type"] for n in nodes))
