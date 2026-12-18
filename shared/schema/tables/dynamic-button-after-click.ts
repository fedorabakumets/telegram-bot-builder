/** @fileoverview Общие режимы динамической клавиатуры после нажатия кнопки. */
import { z } from 'zod';

/** Старые и неизвестные значения оставляют клавиатуру без изменений. */
export const dynamicButtonAfterClickSchema = z.enum(['keep', 'hide_button', 'hide_keyboard']).catch('keep');

/** Режим после нажатия динамической кнопки. */
export type DynamicButtonAfterClick = z.infer<typeof dynamicButtonAfterClickSchema>;
