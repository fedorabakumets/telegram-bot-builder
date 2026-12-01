/** @fileoverview Ленивое сравнение снимков и кодирование пакета без повторной сериализации большого холста. */
import type { BotDataWithSheets } from '@shared/schema';
import type { CanvasSyncMessage } from '@shared/canvas-sync/canvas-sync-message';

/** Известный снимок проекта с необязательным строковым представлением. */
export interface CanvasSnapshot {
  /** Проект исходных данных. */
  projectId: number;
  /** Данные сохраняются по ссылке до необходимости сравнить содержимое. */
  data: BotDataWithSheets;
  /** Представление вычисляется только при отправке или сравнении с входящим снимком. */
  payload?: string;
}

/**
 * Вычисляет строковое представление снимка только один раз.
 * @param snapshot - Локальный или полученный снимок.
 * @returns JSON состояния холста.
 */
export function canvasSnapshotPayload(snapshot: CanvasSnapshot): string {
  return snapshot.payload ??= JSON.stringify(snapshot.data);
}

/**
 * Сравнивает снимки одного проекта, избегая сериализации при совпадении ссылки.
 * @param previous - Предыдущее известное состояние проекта.
 * @param next - Проверяемое состояние проекта.
 * @returns Признак совпадения содержимого.
 */
export function sameCanvasSnapshot(previous: CanvasSnapshot | undefined, next: CanvasSnapshot): boolean {
  return previous?.projectId === next.projectId
    && (previous.data === next.data || canvasSnapshotPayload(previous) === canvasSnapshotPayload(next));
}

/**
 * Кодирует небольшой заголовок и добавляет уже вычисленный JSON данных.
 * @param message - Пакет с данными холста для обоих транспортов.
 * @param payload - Уже сериализованное поле data.
 * @returns Совместимый JSON-пакет для WebSocket без второго обхода холста.
 */
export function encodeCanvasSyncMessage(message: CanvasSyncMessage, payload: string): string {
  const encodedHeader = JSON.stringify({ ...message, data: undefined });
  return `${encodedHeader.slice(0, -1)},"data":${payload}}`;
}
