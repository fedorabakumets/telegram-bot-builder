/**
 * @fileoverview Превью узла set_variable на канвасе
 *
 * Отображает список присваиваний с режимом и ключевыми деталями.
 * Формат: переменная = значение [режим-бейдж]
 * Для regex_extract дополнительно показывает паттерн.
 * Для json_format показывает переносы строк и поле сортировки.
 * Максимум 3 строки, остальные за "+N".
 *
 * @module components/editor/canvas/canvas-node/set-variable-preview
 */

import { Node } from '@/types/bot';

/** Одно присваивание переменной */
interface Assignment {
  /** Уникальный идентификатор */
  id: string;
  /** Имя переменной */
  variable: string;
  /** Значение или шаблон */
  value: string;
  /** Режим присваивания */
  mode?: string;
  /** Регулярное выражение (mode=regex_extract) */
  pattern?: string;
  /** Номер группы захвата (mode=regex_extract) */
  regexGroup?: string;
  /** Имя второго массива (mode=array_concat) */
  concatWith?: string;
  /** Поле сортировки массива по убыванию */
  lookupField?: string;
}

/**
 * Маппинг режимов в компактные бейджи для канваса.
 * text — дефолт, не показывается.
 */
const MODE_LABELS: Record<string, string> = {
  expression: 'ƒ(x)',
  random: 'rand',
  random_item: 'pick',
  array_item: 'arr[i]',
  timestamp: 'time',
  format_duration: 'mm:ss',
  format_number: 'num',
  regex_extract: 'regex',
  extract_number: 'int',
  split_get: 'split',
  json_get: 'json',
  substring: 'slice',
  conditional: 'if/else',
  lowercase: 'lower',
  uppercase: 'UPPER',
  trim: 'trim',
  length: 'len',
  lookup: 'lookup',
  str_replace: 'replace',
  json_push: 'push',
  json_format: 'массив → текст',
  array_concat: 'concat',
};

/** Пропсы компонента SetVariablePreview */
interface SetVariablePreviewProps {
  /** Узел типа set_variable */
  node: Node;
}

/** Максимум видимых присваиваний */
const MAX_VISIBLE = 3;

/**
 * Превью узла set_variable на канвасе.
 * Показывает переменную = значение с бейджем режима.
 * @param props - Свойства компонента
 * @returns JSX-элемент превью
 */
export function SetVariablePreview({ node }: SetVariablePreviewProps) {
  const assignments: Assignment[] = (node.data as any)?.assignments || [];

  if (assignments.length === 0) {
    return (
      <span className="text-xs text-slate-400 italic">Нет переменных</span>
    );
  }

  const visible = assignments.slice(0, MAX_VISIBLE);
  const hidden = assignments.length - visible.length;

  return (
    <div className="flex flex-col gap-1 w-full">
      {visible.map((a) => (
        <AssignmentRow key={a.id} assignment={a} />
      ))}
      {hidden > 0 && (
        <span className="text-[10px] text-slate-500">
          +{hidden} ещё
        </span>
      )}
    </div>
  );
}

/**
 * Строка одного присваивания с режимом и деталями
 * @param props - Присваивание
 * @returns JSX-элемент строки
 */
function AssignmentRow({ assignment: a }: { assignment: Assignment }) {
  const mode = a.mode || 'text';
  const modeLabel = MODE_LABELS[mode] || null;
  /** Обозначаем переносы в шаблоне, сохраняя одну строку превью. */
  const value = mode === 'json_format' ? a.value?.replace(/\r?\n/g, '↵') : a.value;
  /** Не показываем бейдж в строке если ниже будет детальная строка с паттерном */
  const showInlineBadge = modeLabel && !(mode === 'regex_extract' && a.pattern);

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-1 leading-tight">
        <span className="font-mono text-[11px] text-emerald-400 truncate max-w-[90px]">
          {a.variable || '…'}
        </span>
        <span className="text-[11px] text-slate-500 flex-shrink-0">=</span>
        <span className="font-mono text-[11px] text-slate-300 truncate max-w-[110px]" title={mode === 'json_format' ? value : undefined}>
          {mode === 'array_concat' ? `${value || '?'} + ${a.concatWith || '?'}` : (value || '""')}
        </span>
        {showInlineBadge && (
          <span className="text-[9px] text-slate-500 flex-shrink-0 ml-0.5">
            {modeLabel}
          </span>
        )}
      </div>
      {mode === 'json_format' && a.lookupField && (
        <span className="text-[10px] text-slate-500 pl-2 truncate max-w-[200px]">
          По убыванию: {a.lookupField}
        </span>
      )}
      {mode === 'regex_extract' && a.pattern && (
        <span className="font-mono text-[9px] text-purple-400/70 pl-2 truncate max-w-[200px]">
          /{a.pattern}/{a.regexGroup && a.regexGroup !== '0' ? ` [${a.regexGroup}]` : ''}
        </span>
      )}
    </div>
  );
}
