"""@fileoverview Регрессии визуальной сборки и проверки доступности межлистовых переходов."""
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import graph as g


class VisualGraphTest(unittest.TestCase):
    """Проверяет независимые снимки и расположение узлов без запуска Telegram."""

    def setUp(self):
        """Создаёт изолированное событие для каждого сценария."""
        g.reset()
        self.addCleanup(g.reset)
        g.sheet("Команды")
        g.add("start_demo", "command_trigger", {"command": "/start"}, "step")

    def test_graph(self):
        """Проверяет цикл с выходом, резервную ветку и цепочку через границу листа."""
        g.sheet("Обработка")
        g.code("step", "status = 'ready'", "route")
        g.condition("route", "status", {"ready": "done", "retry": "step"}, "failure")
        g.message("done", "Готово")
        g.message("failure", "Ошибка")
        self.assertEqual(g.unreachable(), [])
        project = json.loads(json.dumps(g.build()))
        self.assertEqual(g.build(), project)
        self.assertEqual(project["activeSheetId"], project["sheets"][0]["id"])
        step, route, done, failure = project["sheets"][1]["nodes"]
        self.assertLess(step["position"]["x"], route["position"]["x"])
        self.assertLess(route["position"]["x"], done["position"]["x"])
        self.assertGreaterEqual(failure["position"]["y"] - done["position"]["y"], g._height(done))
        self.assertEqual(route["data"]["branches"][-1]["operator"], "else")

    def test_validation(self):
        """Находит пропущенную цель, дубликат и неиспользуемое сообщение."""
        with self.assertRaisesRegex(ValueError, "step"):
            g.build()
        g.message("step", "Вход")
        with self.assertRaisesRegex(ValueError, "step"):
            g.message("step", "Повтор")
        g.message("unused", "Без перехода")
        self.assertEqual(g.unreachable(), ["unused"])

    def test_keyboard(self):
        """Следует по ссылкам на клавиатуру и цели кнопки."""
        g.add("step", "message", {"messageText": "Меню", "keyboardNodeId": "menu"})
        g.add("menu", "keyboard", {"keyboardType": "inline", "buttons": [
            {"id": "next", "text": "Перейти", "action": "goto", "target": "other"}]})
        g.sheet("Ответ")
        g.message("other", "Готово")
        self.assertEqual(g.unreachable(), [])
