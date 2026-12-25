"""@fileoverview Привязка снимков и рабочего окружения бота к проекту, а не группе воркеров."""


def bind_project(ctx, launch, worker_id):
    """Выбирает проект запуска и отдельно сохраняет старое пространство ключей группы."""
    project = launch.get("project_id")
    if project is None:
        project = (ctx.env or {}).get("PROJECT_ID") or worker_id
    if type(project) not in (str, int):
        raise ValueError("Некорректный идентификатор проекта")
    ctx.project_id = int(project)
    ctx.legacy_project_id = int(worker_id)
    if ctx.project_id > 0:
        ctx.env = {**(ctx.env or {}), "PROJECT_ID": str(ctx.project_id)}


def bind_child_project(ctx, launch):
    """Принимает числовую группу родителя; именованные группы раньше не писали снимков."""
    group = str(launch.get("legacy_project_id", "0"))
    bind_project(ctx, launch, int(group) if group.removeprefix("-").isdecimal() else 0)
