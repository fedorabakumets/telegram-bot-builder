/**
 * @fileoverview Системные переменные для Telegram Bot Builder
 * Содержит константы и типы для системных переменных.
 * @module system-variables
 */

/** Каталог имён совпадает с проверками переменных при сохранении нод. */
export { SYSTEM_VARIABLES, type SystemVariable } from '@shared/system-variables';

/**
 * Получает иконку для типа переменной
 * @param {string} nodeType - Тип узла источника переменной
 * @returns {string} Название иконки FontAwesome без префикса 'fa-'
 */
export function getVariableIcon(nodeType: string): string {
  const icons: Record<string, string> = {
    'user-input': 'keyboard', 'system': 'cog', 'start': 'terminal',
    'command': 'terminal', 'conditional': 'code-branch',
    'managed_bot_updated_trigger': 'robot',
    'get_managed_bot_token': 'key',
    'http_request': 'globe',
    'api_trigger': 'plug',
    'input': 'keyboard',
    'table': 'table',
  };
  return icons[nodeType] || 'cube';
}

/**
 * Получает цветовой градиент для типа переменной
 * @param {string} nodeType - Тип узла источника переменной
 * @returns {string} Классы Tailwind для градиента
 */
export function getVariableColor(nodeType: string): string {
  const gradients: Record<string, string> = {
    'user-input': 'from-blue-400 to-blue-500', 'system': 'from-teal-400 to-teal-500',
    'start': 'from-orange-400 to-orange-500', 'command': 'from-orange-400 to-orange-500',
    'conditional': 'from-purple-400 to-purple-500',
    'managed_bot_updated_trigger': 'from-indigo-400 to-indigo-500',
    'get_managed_bot_token': 'from-indigo-400 to-violet-500',
    'http_request': 'from-sky-400 to-blue-500',
    'api_trigger': 'from-violet-400 to-purple-500',
    'input': 'from-cyan-400 to-cyan-500',
    'table': 'from-amber-400 to-orange-500',
  };
  return gradients[nodeType] || 'from-gray-400 to-gray-500';
}

/**
 * Получает текстовый бейдж для типа переменной
 * @param {string} nodeType - Тип узла источника переменной
 * @returns {string} Локализованное название типа
 */
export function getVariableBadge(nodeType: string): string {
  const badges: Record<string, string> = {
    'user-input': 'Ввод', 'system': 'Система', 'start': 'Команда',
    'command': 'Команда', 'conditional': 'Условие',
    'managed_bot_updated_trigger': 'Управляемый бот',
    'get_managed_bot_token': 'Токен бота',
    'http_request': 'HTTP',
    'api_trigger': 'API',
    'input': 'Ввод',
    'table': '📊 Таблица',
  };
  return badges[nodeType] || 'Другое';
}
