/** @fileoverview Передача операции палитры через штатное перетаскивание на холст. */
import { nanoid } from 'nanoid';
import type { Node } from '@shared/schema';

/** Отличает перенос метода от переноса готового компонента или файла. */
export const collectionOperationDragType = 'application/x-botcraft-collection-operation';

/** Действие одной начатой операции в пределах проекта и листа. */
interface CollectionDrag {
  /** Идентификатор жеста для проверки источника переноса. */
  id: string;
  /** Проект исходной палитры. */
  projectId: number;
  /** Лист, на котором начался перенос. */
  sheetId?: string;
  /** Загружает и добавляет метод в вычисленной точке холста. */
  place: (position: Node['position']) => void;
}

let active: CollectionDrag | undefined;

/**
 * Регистрирует перенос метода и сохраняет в событии только идентификатор жеста.
 * @param transfer - Данные перетаскивания браузера.
 * @param context - Источник и действие добавления.
 * @returns Отмена незавершённого переноса.
 */
export function startCollectionOperationDrag(transfer: DataTransfer, context: Omit<CollectionDrag, 'id'>) {
  const drag = { ...context, id: nanoid() };
  transfer.effectAllowed = 'copy';
  transfer.setData(collectionOperationDragType, drag.id);
  active = drag;
  return () => { if (active === drag) active = undefined; };
}

/**
 * Возвращает действие для одноразового сброса на холст того же проекта и листа.
 * @param transfer - Данные перетаскивания браузера.
 * @param projectId - Проект целевого холста.
 * @param sheetId - Активный лист целевого холста.
 * @returns Действие размещения либо undefined для неподходящего переноса.
 */
export function takeCollectionOperationDrag(transfer: DataTransfer, projectId?: number, sheetId?: string): CollectionDrag['place'] | undefined {
  const drag = active;
  if (!drag || transfer.getData(collectionOperationDragType) !== drag.id) return undefined;
  active = undefined;
  return drag.projectId === projectId && drag.sheetId === sheetId ? drag.place : undefined;
}
