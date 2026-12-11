/** @fileoverview Русские подписи категорий Telegram Bot API в панели элементов. */

/** Подписи из русской версии Swagger и название категории виджетов. */
const telegramTags = new Map([
  ['Bot Info', 'Информация'], ['Updates', 'Обновления'], ['Messages', 'Сообщения'],
  ['Rich', 'Rich-сообщения'], ['Ephemeral', 'Эфемерные'], ['Widgets', 'Виджеты'],
  ['Edit', 'Редактирование'], ['Media', 'Медиа'], ['Payments', 'Оплата'],
  ['Polls', 'Опросы'], ['Callbacks', 'Обратные вызовы'], ['Chat', 'Чат'],
  ['Admin', 'Администрирование'], ['Forum', 'Форум'], ['Files', 'Файлы'],
  ['Stickers', 'Стикеры'], ['Games', 'Игры'], ['Stories', 'Истории'],
  ['Business', 'Бизнес'], ['Other', 'Другое'],
]);

/**
 * Подписывает тег, сохраняя исходные имена в остальных коллекциях.
 * @param collectionTitle - Название коллекции из OpenAPI.
 * @param tag - Исходное имя категории.
 * @returns Подпись группы в панели.
 */
export function apiCollectionTagLabel(collectionTitle: string, tag: string) {
  if (!tag) return 'Без категории';
  return collectionTitle.trim().toLowerCase() === 'telegram bot api' ? telegramTags.get(tag) ?? tag : tag;
}
