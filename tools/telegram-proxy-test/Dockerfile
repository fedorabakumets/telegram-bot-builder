# @fileoverview Изолированный тестовый прокси без сторонних пакетов и прав root.
FROM python:3.13-alpine
WORKDIR /app
COPY proxy.py /app/proxy.py
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=1080
USER 65534:65534
EXPOSE 1080
CMD ["python", "-u", "/app/proxy.py"]
