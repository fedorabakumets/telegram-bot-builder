"""@fileoverview Привязка публичных имён к оригинальным инструментам каждого сервера."""


def _catalog():
    import re
    import hashlib
    tools, bindings, failures = [], {}, []

    def ident(value):
        key = re.sub(r"[^a-zA-Z0-9_-]+", "_", value.strip()).strip("_") or "x"
        return "n" + key if key[0].isdigit() else key

    for server, result in _s.pop("mcp_lists", []):
        label = server["name"]
        if not isinstance(result, list):
            failures.append(label + " — " + str(result))
            continue
        for tool in result:
            if not isinstance(tool, dict) or not isinstance(tool.get("name"), str):
                continue
            original = tool["name"]
            base = ident(label) + "__" + ident(original)
            if len(base) > 64:
                base = base[:48] + "_" + hashlib.sha256((label + "\n" + original).encode()).hexdigest()[:15]
            public = base
            index = 2
            while public in bindings or public in ("web_search", "fetch_url"):
                suffix = "_" + str(index)
                public = base[:64-len(suffix)] + suffix
                index += 1
            schema = tool.get("inputSchema") or {"type": "object", "properties": {}}
            if not isinstance(schema, dict):
                continue
            bindings[public] = dict(builder=bool(server.get("builder")), server=label, name=original,
                                    schema=schema, key=_fingerprint(server),
                                    read_only=(tool.get("annotations") or {}).get("readOnlyHint") is True,
                                    dangerous=bool((tool.get("annotations") or {}).get("destructiveHint")))
            tools.append({"type": "function", "function": {
                "name": public, "description": _redact(str(tool.get("description") or original))[:4096], "parameters": schema}})
    if _s.get("mcp_error"):
        failures.append(_s["mcp_error"])
    _s.update(tools=tools, failures=failures, mcp_bindings=bindings,
              has_builder=any(t["builder"] for t in bindings.values()))


_catalog()
