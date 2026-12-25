/** @fileoverview Единая схема подтверждённого удаления переменных для API и документации. */
import { z } from 'zod';

/** Удаление всех ключей требует явного флага, отсутствие ключа недостаточно. */
const tokenId = z.number().int().positive().max(2147483647);
export const deleteVariableCommand = z.union([
  z.object({ tokenId, all: z.literal(true) }).strict(),
  z.object({ tokenId, key: z.string().refine(key =>
    !key.includes('\0') && !['__fsm_state__', '__fsm_data__'].includes(key)) }).strict(),
]);
