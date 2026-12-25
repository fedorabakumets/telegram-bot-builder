/** @fileoverview Общие проверяемые контракты узлов и пакетных изменений сценария для MCP. */
import { z } from 'zod';
import { nodeSchema } from './schema/tables/node-schema';

/** Полный узел сохраняет общие поля и расширения совместимых проектов. */
export const scenarioNodeSchema = nodeSchema.extend({ data: nodeSchema.shape.data.passthrough() }).passthrough();
/**
 * Zod 4 применяет default даже внутри optional. Убираем обёртки только
 * на уровне полей патча, сохраняя проверку каждого переданного значения.
 * @param field - Схема отдельной настройки полного узла
 * @returns Необязательная настройка без подстановки значения
 */
function patchField(field: z.ZodType) {
  while (field instanceof z.ZodDefault || field instanceof z.ZodOptional) {
    field = field.unwrap() as z.ZodType;
  }
  return field.optional();
}

/** Для обновления используем те же допустимые значения, что и при создании. */
const settings = nodeSchema.shape.data.shape;
const patchSettings = Object.fromEntries(Object.entries(settings).map(([key, field]) =>
  [key, patchField(field)])) as {
    /** Исходные типы входного и проверенного значения поля. */
    [K in keyof typeof settings]: z.ZodOptional<z.ZodType<z.output<typeof settings[K]>, z.input<typeof settings[K]>>>;
  };

/** Частичное изменение не подставляет значения отсутствующих полей данных. */
export const scenarioNodePatchSchema = z.object({
  /** Новый тип узла. */
  type: nodeSchema.shape.type.optional(),
  /** Новая позиция на холсте. */
  position: nodeSchema.shape.position.optional(),
  /** Изменяемые настройки узла; расширения сохраняются для совместимости. */
  data: z.object(patchSettings).passthrough().optional(),
}).strict();
/** Идентификатор существующего объекта сценария. */
const id = z.string().min(1);
/** Необязательный лист: отсутствие означает поиск или активный лист согласно операции. */
const sheet = { sheet_id: id.optional() };
/** Параметры ребра совпадают с поддерживаемыми портами холста. */
const edge = { from_id: id, to_id: id, ...sheet, branch: z.string().optional(),
  port_type: z.enum(['auto-transition', 'trigger-next', 'button-goto', 'input-target']).optional() };
/** Одна из двенадцати операций; чужие поля отклоняются, а не исчезают молча. */
export const scenarioOperationSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('add_node'), node: scenarioNodeSchema, ...sheet }).strict(),
  z.object({ op: z.literal('update_node'), node_id: id, patch: scenarioNodePatchSchema, ...sheet }).strict(),
  z.object({ op: z.literal('remove_node'), node_id: id, ...sheet }).strict(),
  z.object({ op: z.literal('connect_nodes'), ...edge }).strict(),
  z.object({ op: z.literal('disconnect_nodes'), ...edge }).strict(),
  z.object({ op: z.literal('move_node'), node_id: id, to_sheet_id: id,
    from_sheet_id: id.optional(), position: nodeSchema.shape.position.optional() }).strict(),
  z.object({ op: z.literal('duplicate_node'), node_id: id, ...sheet,
    position: nodeSchema.shape.position.optional() }).strict(),
  z.object({ op: z.literal('add_sheet'), name: z.string().optional(), id: id.optional() }).strict(),
  z.object({ op: z.literal('rename_sheet'), sheet_id: id, name: z.string() }).strict(),
  z.object({ op: z.literal('remove_sheet'), sheet_id: id }).strict(),
  z.object({ op: z.literal('duplicate_sheet'), sheet_id: id }).strict(),
  z.object({ op: z.literal('set_active_sheet'), sheet_id: id }).strict(),
]);
/** Пустой пакет не является изменением; максимальный размер ограничен транспортом MCP. */
export const scenarioOperationsSchema = z.array(scenarioOperationSchema).min(1);
