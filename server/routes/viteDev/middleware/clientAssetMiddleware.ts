/** @fileoverview Раздача клиентской сборки без кеширования HTML и подмены пропавших чанков. */
import express, { type RequestHandler, type Response } from 'express';
import path from 'node:path';

/**
 * Запрещает повторное использование HTML после обновления клиентской сборки.
 * @param response - Ответ клиенту.
 */
function preventHtmlCaching(response: Response): void {
  response.set({ 'Cache-Control': 'no-cache, no-store, must-revalidate', Pragma: 'no-cache', Expires: '0' });
}

/**
 * Создаёт статическую раздачу с актуальным индексом приложения.
 * @param root - Каталог публичных файлов или клиентской сборки.
 * @returns Middleware статических файлов.
 */
export function createClientStatic(root: string): RequestHandler {
  return express.static(root, {
    setHeaders(response, filePath) {
      if (path.basename(filePath).toLowerCase() === 'index.html') preventHtmlCaching(response);
    },
  });
}

/**
 * Возвращает 404 для отсутствующего ресурса вместо HTML страницы приложения.
 * @param request - HTTP запрос после проверки всех каталогов ресурсов.
 * @param response - HTTP ответ.
 * @param next - Продолжение обработки остальных маршрутов.
 */
export const rejectMissingClientAsset: RequestHandler = (request, response, next) => {
  if (request.path === '/assets' || request.path.startsWith('/assets/')) {
    response.set('Cache-Control', 'no-store').status(404).type('text/plain').send('Ресурс не найден');
    return;
  }
  next();
};

/**
 * Создаёт SPA fallback, всегда загружающий актуальные ссылки на чанки.
 * @param root - Каталог клиентской сборки.
 * @returns Middleware главной страницы приложения.
 */
export function createClientIndexFallback(root: string): RequestHandler {
  return (_request, response) => {
    preventHtmlCaching(response);
    response.sendFile(path.resolve(root, 'index.html'));
  };
}
