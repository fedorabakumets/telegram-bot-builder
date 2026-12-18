"""@fileoverview Разбор HTML без выполнения скриптов и обработки внешних сущностей."""


def _page_text(body, charset=""):
    """Извлекает читаемую часть, заголовок и резервное описание короткой страницы."""
    import re
    from html.parser import HTMLParser

    class _Reader(HTMLParser):
        """Собирает видимый текст страницы и её основной области."""

        def __init__(self):
            super().__init__()
            self.skip = []
            self.parts, self.main, self.title = [], [], []
            self.meta = self.og_meta = self.heading = ""
            self.depth = 0
            self.in_title = False

        def handle_starttag(self, tag, attrs):
            if tag in {"script", "style", "noscript", "nav", "footer", "header", "aside",
                       "form", "svg", "iframe", "button", "select", "template"}:
                self.skip.append(tag)
            if self.skip:
                return
            if tag == "title":
                self.in_title = True
            if tag == "meta":
                fields = dict(attrs)
                prop = (fields.get("name") or fields.get("property") or "").lower()
                if prop == "description":
                    self.meta = self.meta or fields.get("content") or ""
                if prop == "og:description":
                    self.og_meta = self.og_meta or fields.get("content") or ""
                if prop == "og:title":
                    self.heading = fields.get("content") or ""
            if tag in ("article", "main"):
                self.depth += 1
            if tag == "br":
                self.handle_data("\n")

        def handle_endtag(self, tag):
            if self.skip:
                if tag == self.skip[-1]:
                    self.skip.pop()
                return
            if tag == "title":
                self.in_title = False
            if tag in {"p", "div", "li", "h1", "h2", "h3", "h4", "h5", "tr", "section", "article", "pre", "blockquote"}:
                self.handle_data("\n")
            if tag in ("article", "main"):
                self.depth = max(0, self.depth - 1)

        def handle_data(self, data):
            if self.skip:
                return
            if self.in_title:
                self.title.append(data)
                return
            data = "\n" if data == "\n" else data.strip()
            self.parts.append(data)
            if self.depth:
                self.main.append(data)

    found = re.search(rb"""charset\s*=\s*["']?([a-zA-Z0-9._-]+)""", body[:4096], re.I)
    encoding = charset or (found[1].decode("ascii") if found else "utf-8")
    if encoding.lower() not in ("utf-8", "utf8", "windows-1251", "cp1251", "koi8-r",
                                "iso-8859-1", "windows-1252", "gb18030", "shift_jis"):
        encoding = "utf-8"
    reader = _Reader()
    decoded = body.decode(encoding, "replace")
    def collapse(value):
        """Сохраняет абзацы, удаляя пустые строки и повторы пробелов."""
        return "\n".join(" ".join(line.split()) for line in value.splitlines() if line.strip())

    if "<" not in decoded:
        text = collapse(decoded)
        return "", text[:12000] + ("…" if len(text) > 12000 else "")
    reader.feed(decoded)
    reader.close()
    text = collapse(" ".join(reader.main))
    if len(text) < 200:
        text = collapse(" ".join(reader.parts))
    if len(text) < 60:
        meta = ": ".join(filter(None, (reader.heading, reader.meta or reader.og_meta)))
        text = (meta + "\n" + text).strip()
    title = (" ".join(reader.title).strip() or reader.heading)[:512]
    return title, text[:12000] + ("…" if len(text) > 12000 else "")
