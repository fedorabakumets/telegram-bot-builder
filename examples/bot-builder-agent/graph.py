"""@fileoverview Сборка редактируемого графа агента в формате проекта версии 2."""

from collections import defaultdict, deque
from copy import deepcopy
from textwrap import dedent
import re

from node_titles import TITLES


_sheets = {}
_nodes = {}
_current = None


def reset():
    """Очищает черновик перед независимой сборкой в том же процессе."""
    global _current
    _sheets.clear()
    _nodes.clear()
    _current = None


def sheet(name):
    """Выбирает лист по имени, сохраняя порядок первого появления."""
    global _current
    if not name.strip():
        raise ValueError("У листа нет названия")
    if name not in _sheets:
        _sheets[name] = dict(id=f"agent_sheet_{len(_sheets):02d}", name=name, nodes=[],
                             viewState=dict(pan=dict(x=0, y=0), zoom=75))
    _current = _sheets[name]
    return _current


def add(id, type, data, to=None):
    """Регистрирует узел и разрешает ссылки вперёд, в том числе на другие листы."""
    if _current is None:
        raise ValueError("Перед добавлением узла выберите лист")
    if not id or id in _nodes:
        raise ValueError(f"Пустой или повторный идентификатор: {id}")
    fields = deepcopy(data)
    if type == "command_trigger" and not re.fullmatch(r"/[a-z0-9_]{1,32}", fields.get("command", "")):
        raise ValueError(f"Недопустимая команда: {id}")
    if type not in ("comment", "code"):
        fields = dict(buttons=[], messageText="", keyboardType="none", markdown=False,
                      adminOnly=False, showInMenu=False, requiresAuth=False,
                      resizeKeyboard=True, oneTimeKeyboard=False) | fields
    if to:
        fields.update(autoTransitionTo=to, enableAutoTransition=True)
    node = dict(id=id, type=type, data=fields, position=dict(x=0, y=0))
    _nodes[id] = node
    _current["nodes"].append(node)
    return node


def code(id, source, to=None):
    """Добавляет тело асинхронного обработчика с проверкой синтаксиса."""
    text = dedent(source).strip("\n")
    directive = text.startswith("# botcraft:")
    # Переписка одного человека в разных группах не разделяет личные настройки и доступы.
    if 'dp.workflow_data' in text and '"agent_sessions"' in text:
        text = text.replace('dp.workflow_data["agent_sessions"][user_id]', 'dp.workflow_data["agent_sessions"][_session_key]')
        text = text.replace('setdefault("agent_sessions", {}).setdefault(user_id, {})',
                            'setdefault("agent_sessions", {}).setdefault(_session_key, {})')
        text = ('_chat_scope = getattr(getattr(getattr(globals().get("callback_query"), "message", None), "chat", None), "id", user_id)\n'
                '_session_key = (user_id, _chat_scope) if _chat_scope < 0 else user_id\n' + text)
    # Холст показывает первые четыре строки кода. Служебная директива остаётся первой.
    if id in TITLES and not directive:
        text = f"# {TITLES[id]}\n" + text
    compile("async def _node():\n" + "\n".join("    " + line for line in text.split("\n")), id, "exec")
    return add(id, "code", {"code": text}, to)


def message(id, text, to=None):
    """Создаёт текстовое сообщение с подстановкой переменных конструктора."""
    return add(id, "message", {"messageText": text}, to)


def condition(id, variable, cases: dict[str, str], fallback: str):
    """Формирует упорядоченные проверки равенства и последнюю резервную ветку."""
    branches = [dict(id=f"{id}_b{i}", label=value, operator="equals", value=value, target=target)
                for i, (value, target) in enumerate(cases.items())]
    branches.append(dict(id=f"{id}_else", label="Иначе", operator="else", value="", target=fallback))
    return add(id, "condition", dict(variable=variable, branches=branches))


def targets(node):
    """Извлекает статические переходы по идентификаторам узлов без привязки к листу."""
    data = node["data"]
    for field in ("autoTransitionTo", "keyboardNodeId", "afterLoopTo", "httpRequestErrorTarget",
                  "inputTargetNodeId", "inputTarget", "errorTarget"):
        if data.get(field):
            yield data[field]
    for field in ("branches", "parallelBranches", "buttons"):
        for entry in data.get(field, []):
            if entry.get("target") and (field != "buttons" or entry.get("action") == "goto"):
                yield entry["target"]


def _graph():
    """Проверяет существование целей, включая межлистовые переходы."""
    edges = {key: list(dict.fromkeys(targets(node))) for key, node in _nodes.items()}
    for key, children in edges.items():
        for child in children:
            if child not in _nodes:
                raise ValueError(f"Отсутствует цель: {key} → {child}")
    return edges


def unreachable():
    """Возвращает узлы без статического пути от команды или иного события."""
    edges = _graph()
    queue = deque(k for k, n in _nodes.items() if n["type"].endswith("_trigger") or n["type"] == "start")
    seen = set(queue)
    while queue:
        for child in edges[queue.popleft()]:
            if child not in seen:
                seen.add(child)
                queue.append(child)
    return [k for k, n in _nodes.items() if k not in seen and n["type"] != "comment"]


def _height(node):
    """Резервирует место с учётом числа портов, кнопок и строк текста."""
    data = node["data"]
    rows = sum(1 + len(line) // 28 for line in data.get("messageText", "").splitlines())
    return 310 + 22 * min(rows, 22) + 72 * sum(
        len(data.get(field, [])) for field in ("branches", "buttons", "parallelBranches", "assignments"))


def _arrange(nodes, edges):
    """Раскладывает лист по глубине путей, исключая обратные рёбра только из расчёта координат."""
    local = {n["id"]: n for n in nodes if n["type"] != "comment"}
    comments = [n for n in nodes if n["type"] == "comment"]
    top = 160
    for start in range(0, len(comments), 3):
        row = comments[start:start + 3]
        for i, note in enumerate(row):
            note["position"] = dict(x=90 + i * 490, y=top)
        top += max(map(_height, row))
    parents = defaultdict(list)
    active, visited, order = set(), set(), []

    def visit(key):
        """Сохраняет порядок веток условия при топологической сортировке."""
        if key in visited:
            return
        visited.add(key)
        active.add(key)
        for child in reversed(edges[key]):
            if child in local and child not in active:
                parents[child].append(key)
                visit(child)
        active.remove(key)
        order.append(key)

    incoming = {child for key in local for child in edges[key]}
    external = {child for key in edges if key not in local for child in edges[key]}
    for key in reversed(local):
        if key not in incoming or key in external:
            visit(key)
    for key in reversed(local):
        visit(key)
    levels, bottom = {}, {}
    for key in reversed(order):
        level = max((levels[parent] + 1 for parent in parents[key]), default=0)
        levels[key] = level
        anchor = min((local[p]["position"]["y"] for p in parents[key]), default=top)
        y = max(anchor, bottom.get(level, top))
        local[key]["position"] = dict(x=90 + 490 * level, y=y)
        bottom[level] = y + _height(local[key])


def build():
    """Создаёт независимый снимок для экспорта в конструктор."""
    if not _sheets:
        raise ValueError("В проекте нет листов")
    edges = _graph()
    sheets = deepcopy(list(_sheets.values()))
    for page in sheets:
        if not page["nodes"]:
            raise ValueError("Пустой лист: " + page["name"])
        _arrange(page["nodes"], edges)
    return dict(version=2, activeSheetId=sheets[0]["id"], sheets=sheets)
