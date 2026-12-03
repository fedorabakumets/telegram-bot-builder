/** @fileoverview Ленивое дерево ответа HTTP с путями в синтаксисе переменных сценария. */
import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Copy, Info } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

/** У шаблона разрешены буквы, цифры и подчёркивания. Точки и скобки обозначают обход структуры. */
const segment = /^[\p{L}\p{N}_]+$/u;
/** Количество строк ветки, открываемых за один шаг. */
const pageSize = 20;

/** Параметры корня или вложенного значения JSON. */
interface JsonEntryProps {
  /** Ключ объекта, индекс или название корня. */
  label: string;
  /** Значение, уже разобранное JSON-парсером. */
  value: unknown;
  /** Путь без внешних фигурных скобок, если все пройденные ключи представимы. */
  path?: string;
  /** Глубина определяет начальную детализацию и предельный отступ. */
  depth?: number;
  /** Копирует готовый шаблон переменной. */
  onCopy: (template: string) => void;
  /** Описания по путям JSON из схемы соответствующего HTTP-ответа. */
  descriptions?: Record<string, string>;
  /** Ключи до текущей строки, где null соответствует любому индексу массива. */
  schemaPath?: (string | null)[];
  /** Показывает поля верхнего уровня без дополнительной строки контейнера. */
  hideContainer?: boolean;
}

/**
 * Проверяет имя целевой переменной без преобразований, которые изменили бы смысл пути.
 * @param name - Значение поля сохранения ответа.
 * @returns Корень шаблона или отсутствие доступного пути.
 */
export function httpResponseRootPath(name: string): string | undefined {
  return segment.test(name) ? name : undefined;
}

/**
 * Отображает одну запись дерева. Дочерние компоненты появляются только у открытых веток.
 * @param props - Подпись, значение, адрес в переменной ответа и действие копирования.
 * @returns Поле JSON с его значением и доступными действиями.
 */
export function HttpTestJsonEntry({ label, value, path, depth = 0, onCopy, descriptions, schemaPath = [], hideContainer = false }: JsonEntryProps) {
  const [open, setOpen] = useState(depth < 2);
  const [limit, setLimit] = useState(pageSize);
  const array = Array.isArray(value);
  const object = value !== null && typeof value === 'object' && !array ? value as Record<string, unknown> : undefined;
  const keys = useMemo(() => object && Object.keys(object), [object]);
  const count = array ? value.length : keys?.length ?? 0;
  const summary = array ? (count ? `[${count}]` : '[]') : object ? (count ? `{${count}}` : '{}') : undefined;
  const children: ReactNode[] = [];
  if (open || hideContainer) for (let index = 0; index < Math.min(limit, count); index++) {
    const key = array ? index : keys![index];
    const childPath = !path ? undefined : typeof key === 'number' ? `${path}[${key}]` : segment.test(key) ? `${path}.${key}` : undefined;
    const childLabel = typeof key === 'number' ? `[${key}]` : segment.test(key) ? key : JSON.stringify(key);
    children.push(<HttpTestJsonEntry key={key} label={childLabel} value={array ? value[index] : object![key]}
      path={childPath} depth={depth + 1} onCopy={onCopy} descriptions={descriptions}
      schemaPath={descriptions ? [...schemaPath, typeof key === 'number' ? null : key] : undefined} />);
  }
  const template = path && `{${path}}`;
  /** Описание ищется независимо от допустимости имени в шаблоне переменной. */
  const description = descriptions?.[JSON.stringify(schemaPath)];
  /** Открывает очередную порцию полей на текущем уровне дерева. */
  const more = count > limit && <li><button type="button" className="rounded px-2 py-1 font-sans text-xs underline"
    onClick={() => setLimit(limit + pageSize)}>Показать ещё {Math.min(pageSize, count - limit)}</button></li>;
  if (hideContainer) return <>{count > 0 ? children : <li className="py-1 [overflow-wrap:anywhere]">
    {summary ?? JSON.stringify(value)}
  </li>}{more}</>;
  return <li className="min-w-0">
    <div className="flex min-h-7 min-w-0 items-start gap-1">
      {count > 0 ? <button type="button" className="flex min-h-7 min-w-0 flex-1 items-baseline gap-1 text-left"
        aria-expanded={open} aria-label={`${open ? 'Свернуть' : 'Развернуть'} ${label}`} onClick={() => setOpen(!open)}>
        {open ? <ChevronDown aria-hidden="true" size={13} className="shrink-0 self-center" />
          : <ChevronRight aria-hidden="true" size={13} className="shrink-0 self-center" />}
        <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
        <span className="shrink-0 text-muted-foreground">{summary}</span>
      </button> : <div className="min-w-0 flex-1 py-1 pl-4 [overflow-wrap:anywhere]">
        <span className="text-muted-foreground">{label}</span>{': '}
        <span>{summary ?? JSON.stringify(value)}</span>
      </div>}
      {description && <Popover>
        <PopoverTrigger asChild>
          <button type="button" aria-label={`Описание поля ${label}`} title={description}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <Info size={13} aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent aria-label={`Описание поля ${label}`} side="top" align="end"
          className="w-64 max-w-[calc(100vw-2rem)] px-3 py-2 text-xs [overflow-wrap:anywhere]">{description}</PopoverContent>
      </Popover>}
      {template && <HttpResponseCopyButton template={template} onCopy={onCopy} />}
    </div>
    {open && children.length > 0 && <ul className={depth < 5 ? 'ml-1.5 border-l border-border pl-1.5' : undefined}>
      {children}
      {more}
    </ul>}
  </li>;
}

/**
 * Предлагает скопировать именно путь, не помещая в буфер данные из ответа.
 * @param props - Готовый шаблон и обработчик системного буфера.
 * @returns Доступная с клавиатуры кнопка записи в буфер.
 */
export function HttpResponseCopyButton({ template, onCopy }: {
  /** Шаблон подстановки, например {response.result.id}. */
  template: string;
  /** Передаёт текст в буфер с подтверждением результата. */
  onCopy: JsonEntryProps['onCopy'];
}) {
  return <button type="button" title="Скопировать путь" aria-label={`Скопировать путь ${template}`}
    className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    onClick={() => onCopy(template)}><Copy size={13} aria-hidden="true" /></button>;
}
