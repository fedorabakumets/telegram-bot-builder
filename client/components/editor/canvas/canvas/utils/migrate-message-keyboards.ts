/**
 * @fileoverview Миграция legacy-клавиатур из `message`/`send_invoice` в отдельные `keyboard`-узлы.
 *
 * При загрузке проекта этот модуль находит host-узлы со встроенными кнопками
 * и переносит клавиатурные данные в отдельный `keyboard`-узел, связывая его через
 * `keyboardNodeId`. Это позволяет привести старую модель canvas к новой, где
 * клавиатура редактируется отдельной нодой.
 */

import { Node } from '@shared/schema';
import { generateNewId } from './extract-base-id';
import { getKeyboardNodeId, setKeyboardNodeId } from '../../canvas-node/keyboard-connection';

const TRANSFERRED_KEYBOARD_KEYS = [
  'keyboardType',
  'buttons',
  'keyboardLayout',
  'oneTimeKeyboard',
  'resizeKeyboard',
  'allowMultipleSelection',
  'multiSelectVariable',
  'continueButtonText',
  'continueButtonTarget',
] as const;

/** Host-типы с выносом кнопок в keyboard */
const HOISTABLE_HOST_TYPES = new Set(['message', 'send_invoice']);

function cloneValue<T>(value: T): T {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

function resolveKeyboardType(data: Record<string, unknown>): 'inline' | 'reply' {
  return data.keyboardType === 'reply' ? 'reply' : 'inline';
}

function hasMigratableButtons(data: Record<string, unknown>): boolean {
  return Array.isArray(data.buttons) && data.buttons.length > 0;
}

/**
 * Переносит встроенные кнопки `message` / `send_invoice` в отдельные `keyboard`-узлы.
 *
 * Правила:
 * - мигрируем host-узлы с непустыми `buttons`
 * - если linked `keyboard` уже существует, узел пропускается
 * - не создаём заново клавиатуру по оставшейся после удаления ссылке
 * - данные клавиатуры удаляются из host, чтобы не дублировать UI
 * @param nodes - Узлы текущего листа.
 * @param otherNodes - Узлы остальных листов для поиска связанных клавиатур.
 * @returns Узлы текущего листа с однократно перенесёнными клавиатурами.
 */
export function migrateMessageKeyboardsToNodes(nodes: Node[], otherNodes: Node[] = []): Node[] {
  const migratedNodes = nodes.map((node) => ({
    ...node,
    data: { ...(node.data as Record<string, unknown>) },
  })) as Node[];
  const appendedNodes: Node[] = [];
  /** Клавиатуру можно перенести независимо от использующего её сообщения. */
  const keyboards = new Set([...nodes, ...otherNodes].filter(node => node.type === 'keyboard').map(node => node.id));

  for (let index = 0; index < migratedNodes.length; index += 1) {
    const node = migratedNodes[index];
    if (!HOISTABLE_HOST_TYPES.has(node.type as string)) continue;

    const nodeData = node.data as Record<string, unknown>;
    if (nodeData.keyboardMigrated || !hasMigratableButtons(nodeData)) continue;

    const existingKeyboardNodeId = getKeyboardNodeId(nodeData);
    if (existingKeyboardNodeId) {
      if (keyboards.has(existingKeyboardNodeId)) nodeData.keyboardMigrated = true;
      continue;
    }

    const keyboardNodeId = generateNewId(node.id, 'keyboard');
    const keyboardData: Record<string, unknown> = {
      keyboardType: resolveKeyboardType(nodeData),
      buttons: cloneValue(nodeData.buttons) || [],
      oneTimeKeyboard: Boolean(nodeData.oneTimeKeyboard),
      resizeKeyboard: nodeData.resizeKeyboard !== false,
    };

    for (const key of TRANSFERRED_KEYBOARD_KEYS) {
      const value = nodeData[key];
      if (value !== undefined) {
        keyboardData[key] = cloneValue(value);
      }
    }

    const keyboardNode: Node = {
      id: keyboardNodeId,
      type: 'keyboard',
      position: {
        x: node.position.x + 360,
        y: node.position.y,
      },
      data: keyboardData as Node['data'],
    };

    const nextHostData = setKeyboardNodeId(nodeData, keyboardNodeId) as Record<string, unknown>;
    for (const key of TRANSFERRED_KEYBOARD_KEYS) {
      delete nextHostData[key];
    }
    nextHostData.keyboardType = 'none';
    nextHostData.keyboardMigrated = true;
    nextHostData.buttons = [];

    migratedNodes[index] = {
      ...node,
      data: nextHostData as Node['data'],
    };
    appendedNodes.push(keyboardNode);
  }

  return [...migratedNodes, ...appendedNodes];
}
