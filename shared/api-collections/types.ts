/** @fileoverview Общий контракт каталога API и ограничения однофайлового импорта. */

/** Методы исходящих операций OpenAPI, поддерживаемые HTTP-нодой и генератором. */
export const HTTP_REQUEST_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'TRACE'] as const;
/** Максимальное число символов Unicode в кратком описании одного HTTP-ответа. */
export const MAX_RESPONSE_DESCRIPTION_CHARS = 256;

/** Максимальное число байтов в загружаемом документе. */
export const MAX_SPEC_BYTES = 2 * 1024 * 1024;
/** Максимальное число операций. */
export const MAX_OPERATIONS = 2000;
/** Максимальное число необязательных полей для начального показа одной операцией. */
export const MAX_VISIBLE_FIELDS = 256;
/** Максимальное число вариантов одного нативного списка значений в редакторе. */
export const MAX_ENUM_OPTIONS = 4096;
/** Максимальная глубина JSON. */
export const MAX_DEPTH = 64;
/** Максимальное число узлов JSON. */
export const MAX_TREE_ITEMS = 100_000;

/** Публичное описание одной операции. */
export interface CollectionOperation {
  /** HTTP-метод в верхнем регистре. */
  method: string;
  /** Шаблон пути операции. */
  path: string;
  /** Имя из спецификации. */
  operationId?: string;
  /** Заголовок для показа. */
  summary?: string;
  /** Имена категорий из тегов OpenAPI. */
  tags?: string[];
  /** Дополнительные свойства разбора операции. */
  [key: string]: unknown;
}

/** Метаданные спецификации до присвоения идентификатора. */
interface CollectionInfo {
  /** Отображаемое название. */
  title: string;
  /** Версия описываемого сервиса. */
  apiVersion: string;
  /** Версия формата OpenAPI. */
  openapiVersion: string;
  /** Количество пар метод и путь. */
  operationCount: number;
}

/** Метаданные сохранённой коллекции. */
export interface CollectionMeta extends CollectionInfo {
  /** Операции встроенной библиотеки, доступной каждому проекту. */
  builtin?: boolean;
  /** Идентификатор записи в проекте. */
  id: string;
  /** Момент создания в UTC. */
  createdAt: string;
}

/** Результат анализа операций и серверов для интерфейса. */
interface CollectionContents {
  /** Шаблоны адресов серверов. */
  servers: string[];
  /** Замечания о неполноте описаний. */
  warnings: string[];
  /** Операции в исходящем каталоге. */
  operations: CollectionOperation[];
}

/** Ответ при чтении карточки коллекции. */
export type CollectionDetail = CollectionMeta & CollectionContents;

/** Полный результат общего валидатора для предпросмотра, хранения и переноса. */
export interface ParsedCollection extends CollectionInfo, CollectionContents {
  /** Очищенное переносимое описание в формате OpenAPI. */
  document: Record<string, unknown>;
}

/** Отказ импорта с сообщением, которое безопасно показывать пользователю. */
export class CollectionImportError extends Error {
  /**
   * Формирует единый ответ для интерфейса и HTTP.
   * @param status - Код состояния HTTP.
   * @param code - Стабильный код причины отказа.
   * @param message - Понятное сообщение.
   * @param pointer - Место ошибки в документе.
   */
  constructor(
    readonly status: 400 | 413 | 422,
    readonly code: string,
    message: string,
    readonly pointer?: string,
  ) {
    super(message);
    this.name = 'CollectionImportError';
  }
}

/** Описание редактируемого поля входного запроса. */
export interface OperationBodyField {
  /** Имя параметра или свойства JSON. */
  name: string;
  /** Короткая подпись из title схемы, если её указал автор. */
  title?: string;
  /** Признак чувствительного поля, учитываемый при отборе публичных вариантов из спецификации. */
  sensitive?: boolean;
  /** Тип значения для формы запроса. */
  type: string;
  /** Обязательно ли заполнять поле по спецификации. */
  required: boolean;
  /** Пояснение автора спецификации. */
  description?: string;
  /** Публичный скалярный пример для разовой проверки. */
  example?: OperationEnumValue;
}

/** Параметр запроса с расположением в HTTP. */
export interface OperationParameter extends OperationBodyField {
  /** Часть HTTP-запроса, куда следует поместить значение. */
  in: 'path' | 'query' | 'header' | 'cookie';
  /** Показывать необязательное поле сразу при создании HTTP-ноды. */
  showInitially?: true;
  /** Полный список безопасных скалярных значений для query-параметра или заголовка. */
  enumValues?: OperationEnumValue[];
}

/** Значение JSON, которое может быть отдельным вариантом поля ввода. */
export type OperationEnumValue = string | number | boolean | null;

/** Ссылка на параметр, выбранный для начального показа в HTTP-ноде. */
export interface VisibleOperationField {
  /** Расположение параметра в запросе. */
  in: 'query' | 'header';
  /** Точное имя параметра из спецификации. */
  name: string;
}

/** Описание входного тела выбранной операции. */
export interface OperationRequestBody {
  /** Пояснение к телу от автора спецификации. */
  description?: string;
  /** Требуется ли тело запроса целиком. */
  required: boolean;
  /** Перечисленные в спецификации типы содержимого. */
  mediaTypes: string[];
  /** Предпочтительный тип содержимого, если хотя бы один описан. */
  mediaType?: string;
  /** Поля первого уровня для выбранного типа содержимого. */
  fields: OperationBodyField[];
  /** Условия обязательности полей верхнего уровня JSON Schema. */
  requiredRules?: OperationRequiredRule[];
}

/** Условие обязательности полей тела по простому значению дискриминатора. */
export interface OperationRequiredRule {
  /** Имя проверяемого поля в объекте запроса. */
  field: string;
  /** Значение для сравнения с сохранением типа JSON. */
  equals: string | number | boolean | null;
  /** Результат условия, когда дискриминатор отсутствует в объекте. */
  matchesWhenMissing: boolean;
  /** Имена обязательных полей для совпадения. */
  thenRequired: string[];
  /** Имена обязательных полей для несовпадения. */
  elseRequired: string[];
}

/** Готовая для HTTP-ноды форма одной операции. */
export interface OperationTemplate extends CollectionOperation {
  /** Безопасная абсолютная ссылка на внешнюю документацию именно этой операции. */
  documentationUrl?: string;
  /** Текст externalDocs.description при наличии ссылки на документацию операции. */
  documentationDescription?: string;
  /** Шаблоны адресов серверов с учётом ближайшего переопределения. */
  servers: string[];
  /** Пояснения к переменным пути выбранного сервера, для которых операция не задала собственного описания. */
  serverPathParameters?: {
    /** Имя переменной, встречающееся в пути адреса первого сервера. */
    name: string;
    /** Пояснение из servers[].variables, без значения переменной. */
    description: string;
  }[];
  /** Входные параметры после наследования и переопределения. */
  parameters: OperationParameter[];
  /** Поддерживаемые форматы и поля тела запроса. */
  requestBody?: OperationRequestBody;
  /** Короткое описание одного объявленного успешного ответа. */
  successResponse?: OperationSuccessResponse;
  /** Точные коды ответов и диапазоны операции в порядке сопоставления веток HTTP-ноды. */
  responseStatuses?: string[];
  /** Краткие описания объявленных кодов, диапазонов и ответа по умолчанию из спецификации. */
  responseDescriptions?: Record<string, string>;
  /** Описания полей JSON по статусу и сериализованному пути в схеме. */
  responseFieldDescriptions?: Record<string, Record<string, string>>;
}

/** Сведения о результате запроса, сохраняемом в переменную ноды. */
export interface OperationSuccessResponse {
  /** Объявленный HTTP-код 200–299 или диапазон 2XX. */
  status: string;
  /** Краткое описание результата из спецификации. */
  description?: string;
  /** Тип содержимого при наличии тела. */
  mediaType?: string;
  /** До пяти имён доступных полей верхнего уровня. */
  fields?: string[];
}
