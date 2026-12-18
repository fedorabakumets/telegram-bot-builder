"""@fileoverview Чтение только своей записи из явно подключённой архивной базы Go."""

def _legacy_profile(path):
    """Открывает неизменяемый архив только для чтения, не копируя чужие строки."""
    from contextlib import closing
    from pathlib import Path
    import sqlite3
    if not _cipher or _owner != str(user_id):
        raise ValueError("Импорт доступен только с ключом шифрования в личном чате")
    uri = Path(path).resolve(strict=True).as_uri() + "?mode=ro"
    with closing(sqlite3.connect(uri, uri=True, timeout=3)) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA query_only=ON")
        db.execute("PRAGMA trusted_schema=OFF")
        tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        row = db.execute("SELECT * FROM users WHERE telegram_user_id=?", (user_id,)).fetchone()
        if row is None:
            return {}
        profile = dict(row)
        if "auto_access" in tables:
            auto = db.execute("SELECT * FROM auto_access WHERE telegram_user_id=?", (user_id,)).fetchone()
            profile["auto_access"] = dict(auto) if auto else {}
        if "mcp_servers" in tables:
            builder = db.execute("SELECT * FROM mcp_servers WHERE telegram_user_id=? AND builder=1 ORDER BY id LIMIT 1",
                                 (user_id,)).fetchone()
            if builder:
                credentials = _json.loads(builder["auth_json"] or "{}")
                profile.update(mcp_token=credentials.get("token") or profile.get("mcp_token"),
                               mcp_url=builder["url"] or profile.get("mcp_url"))
                profile["builder_enabled"] = bool(builder["enabled"])
        return profile


async def _read_profile():
    """После первого сохранения архив больше не используется."""
    _profile = _decode("state", None)
    if _profile is None:
        _archive = _os.getenv("AGENT_LEGACY_SQLITE", "").strip()
        if _archive and _owner == str(user_id):
            import asyncio as _asyncio
            _profile = await _asyncio.to_thread(_legacy_profile, _archive)
        else:
            _profile = {}
    _migrate(_profile)
    return _profile
