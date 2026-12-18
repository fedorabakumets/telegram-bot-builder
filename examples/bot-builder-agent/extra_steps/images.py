"""@fileoverview Загрузка изображений из запроса и сообщения, на которое ответили."""


async def _load_images(bot, message):
    """Ограничивает общий объём вложений при скачивании и перед кодированием."""
    import asyncio
    import base64
    import io
    import mimetypes

    class _Buffer(io.BytesIO):
        """Прерывает скачивание сразу при превышении лимита."""

        def write(self, data):
            if self.tell() + len(data) > remaining:
                raise OverflowError()
            return super().write(data)

    remaining = 6 << 20
    images = []
    for source in (message, getattr(message, "reply_to_message", None)):
        photos = getattr(source, "photo", None)
        attachment = photos[-1] if photos else getattr(source, "document", None)
        mime = "image/jpeg" if photos else (getattr(attachment, "mime_type", "") or "").lower()
        if not attachment or not mime.startswith("image/"):
            continue
        if (attachment.file_size or 0) > 6 << 20:
            continue
        if not remaining or len(images) >= 4 or (attachment.file_size or 0) > remaining:
            break
        try:
            file = await asyncio.wait_for(bot.get_file(attachment.file_id), timeout=8)
            if not file.file_path or (file.file_size or 0) > 6 << 20:
                continue
            if (file.file_size or 0) > remaining:
                break
            with _Buffer() as buf:
                await asyncio.wait_for(bot.download_file(file.file_path, destination=buf), timeout=20)
                data = buf.getvalue()
            if not data:
                continue
            # Telegram иногда возвращает .bin для документа с указанным типом картинки.
            guessed = mimetypes.guess_type(file.file_path)[0] or ""
            if guessed.startswith("image/"):
                mime = guessed
            if mime not in ("image/png", "image/jpeg", "image/gif", "image/webp", "image/bmp", "image/avif"):
                continue
            remaining -= len(data)
            encoded = await asyncio.to_thread(base64.b64encode, data)
            images.append("data:" + mime + ";base64," + encoded.decode("ascii"))
        except OverflowError:
            if not images:
                continue
            break
        except Exception:
            continue
    return images
