/** @fileoverview Геометрические типы пространственного уровня детализации холста. */

/** Узел без чтения содержимого сообщения или медиа. */
export interface CanvasSpatialNode {
  /** Идентификатор карточки. */
  id: string;
  /** Положение в координатах холста. */
  position: { /** Горизонтальная координата. */ x: number; /** Вертикальная координата. */ y: number };
}
/** Последние реальные размеры карточки. */
export interface CanvasSpatialSize {
  /** Ширина без масштаба камеры. */
  width: number;
  /** Высота без масштаба камеры. */
  height: number;
}
/** Камера и доступная ей видимая область в экранных пикселях. */
export interface CanvasSpatialCamera {
  /** Смещение камеры. */
  pan: { /** Горизонтальный сдвиг. */ x: number; /** Вертикальный сдвиг. */ y: number };
  /** Масштаб в процентах. */
  zoom: number;
  /** Ширина видимого холста. */
  width: number;
  /** Высота видимого холста. */
  height: number;
}
/** Канал уведомлений только при смене набора подробных карточек. */
export interface CanvasSpatialContext {
  /** Проект и лист, которым принадлежат идентификаторы карточек. */
  scopeKey: string;
  /** Совместимый признак прежнего обзора; видимые карточки всегда отображаются полностью. */
  overview: boolean;
}
/** Канал уведомлений только при смене набора подробных карточек. */
export interface CanvasSpatialStore {
  /** Подписка на вход и выход карточек из рабочей области. */
  subscribe: (listener: () => void) => () => void;
  /** Стабильный набор подробных карточек либо отсутствие первой публикации. */
  getSnapshot: () => ReadonlySet<string> | null;
  /** Подписка на свежий состав карточек в видимой области без тёплого кэша. */
  subscribeVisible: (listener: () => void) => () => void;
  /** Стабильный набор визуально подробных карточек при любом масштабе. */
  getVisibleSnapshot: () => ReadonlySet<string> | null;
  /** Последняя камера, включая кадры живого жеста. */
  getCamera: () => CanvasSpatialCamera;
  /** Рисуется ли камера напрямую до завершённого состояния React. */
  isLive: () => boolean;
  /** Проверяет область и режим, которым принадлежит текущий прогрев. */
  isContextCurrent: (context: CanvasSpatialContext) => boolean;
  /** Проверяет область идентификаторов независимо от визуального обзора. */
  isScopeCurrent: (scopeKey: string) => boolean;
  /** Обновляет ссылки на геометрию, не копируя данные карточек. */
  setGeometry: (nodes: readonly CanvasSpatialNode[], sizes: ReadonlyMap<string, CanvasSpatialSize>, context?: CanvasSpatialContext) => void;
  /** Проверяет, относится ли снимок к текущему неизменяемому набору узлов. */
  isGeometryCurrent: (nodes: readonly CanvasSpatialNode[], sizes: ReadonlyMap<string, CanvasSpatialSize>) => boolean;
  /** Публикует реальный кадр перемещения или масштабирования. */
  publishFrame: (pan: CanvasSpatialCamera['pan'], zoom: number, width: number, height: number) => void;
  /** Синхронизирует ручной FIT, размер области и завершённое состояние React. */
  commitCamera: (pan: CanvasSpatialCamera['pan'], zoom: number, width: number, height: number) => void;
}
