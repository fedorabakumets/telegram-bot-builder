/** @fileoverview Единое преобразование путей Express для сбора Swagger и аудита исходного кода. */
/**
 * Предоставляет общее имя параметра для PUT и DELETE одного URL токена.
 * @param literal - Литерал Express с именами параметров обработчика.
 * @returns Путь OpenAPI без изменения сегментов или метода.
 */
export function toOpenApiPath(literal: string) {
  const path = literal === '/api/projects/:id/tokens/:tokenId' ? '/api/projects/:projectId/tokens/:tokenId' : literal;
  return path.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
}
