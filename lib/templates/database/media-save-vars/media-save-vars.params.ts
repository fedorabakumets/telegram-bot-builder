/** @fileoverview Параметры фрагмента генератора для сохранения адресов медиа. */
import type { z } from 'zod';
import type { mediaSaveVarsParamsSchema } from './media-save-vars.schema';

/** Входные поля до применения значений по умолчанию. */
export type MediaSaveVarsTemplateParams = z.input<typeof mediaSaveVarsParamsSchema>;
