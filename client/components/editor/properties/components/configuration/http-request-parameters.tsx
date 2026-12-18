/** @fileoverview Редактор query-параметров и заголовков HTTP-ноды с выбором полей коллекции. */
import { useRef } from 'react';
import { nanoid } from 'nanoid';
import type { Node } from '@shared/schema';
import type { OperationParameter } from '@shared/api-collections/types';
import { isEditableOperationParameter } from '@/components/editor/api-collections/operation-inputs';
import { jsonToPairs, KeyValueEditor, pairsToJson, type KeyValuePair } from '../common/key-value-editor';
import { persistParameterRows, rememberParameterRows } from './http-parameter-rows';
import { projectHttpRows } from './http-omitted-parameters';
import { HttpParameterPicker, type HttpParameterChoice } from './http-parameter-picker';
import { httpValueKind } from '../common/http-parameter-value-kind';
import type { Variable } from '../../../inline-rich/types';

/** Настройки одной секции параметров. */
interface HttpRequestParametersProps {
  /** Конфигурация выбранной HTTP-ноды. */
  data: Node['data'];
  /** Расположение параметра в запросе. */
  location: 'query' | 'header';
  /** Параметры операции, загруженной из коллекции текущего проекта. */
  parameterHints?: OperationParameter[];
  /** Переменные сценария, доступные в меню значений query-параметров. */
  textVariables?: Variable[];
  /** Сохраняет изменения в штатные поля запроса. */
  onUpdate: (updates: Partial<Node['data']>) => void;
}

/**
 * Показывает редактируемые поля и предлагает добавить отсутствующие параметры операции.
 * @param props - Расположение параметров и обновляемая конфигурация.
 * @returns Редактор параметров запроса.
 */
export function HttpRequestParameters({ data, location, parameterHints, textVariables = [], onUpdate }: HttpRequestParametersProps) {
  const isHeader = location === 'header';
  const raw = isHeader ? data.httpRequestHeaders : data.httpRequestQueryParams;
  const remembered = useRef(new Map<string, string>());
  /** Имена HTTP-заголовков сравниваются без учёта регистра. */
  const normalize = (name: string) => isHeader ? name.toLowerCase() : name;
  const hints = new Map((parameterHints ?? []).filter(hint => hint.in === location)
    .map(hint => [normalize(hint.name), hint] as const));
  const editable = Array.from(hints.values()).filter(isEditableOperationParameter);
  const initial = editable.filter(hint => hint.required || hint.showInitially);
  const markers = data.httpRequestOmittedParameters ?? [];
  const omitted = markers.filter(entry => entry.in === location);
  const { rows, saved, fixed, order, omittedIds } = projectHttpRows(jsonToPairs(raw || ''), omitted, initial, normalize, remembered.current);
  const savedEmpty = new Set(saved.filter(pair => pair.value === '').map(pair => pair.id));
  const candidates = [...editable,
    ...(data.httpCollectionOperation?.optionalParameters ?? [])];
  const keys = new Set(rows.map(pair => normalize(pair.key)));
  const savedTitles = new Map((isHeader ? [] : data.httpCollectionOperation?.queryParameterHints ?? [])
    .map(hint => [hint.name, hint.title] as const));
  const available: HttpParameterChoice[] = [];
  for (const candidate of candidates) {
    const key = normalize(candidate.name);
    if (candidate.in === location && !keys.has(key)) {
      const hint = hints.get(key);
      available.push({ name: candidate.name, description: hint?.description, title: hint?.title ?? savedTitles.get(key) });
      keys.add(key);
    }
  }

  /**
   * Сериализует пары в штатный формат текущего поля.
   * @param updated - Обновлённые пары имён и значений.
   * @param editedValueId - Строка, для которой пользователь явно выбрал или ввёл значение.
   * @param omitId - Строка, которая остаётся в форме в режиме «Не передавать».
   */
  function savePairs(updated: KeyValuePair[], editedValueId?: string, omitId?: string) {
    const nextOmitted = updated.filter(row => row.id === omitId || (omittedIds.has(row.id) && row.id !== editedValueId));
    const unsent = new Set(nextOmitted.map(row => row.id));
    remembered.current = rememberParameterRows(updated, normalize);
    const payload = persistParameterRows(updated.filter(row => !unsent.has(row.id)), saved, fixed, editedValueId);
    const patch: Partial<Node['data']> = {};
    if (payload.length !== saved.length || payload.some((row, i) => row.key !== saved[i].key || row.value !== saved[i].value)) {
      if (isHeader) patch.httpRequestHeaders = payload.length ? JSON.stringify(Object.fromEntries(payload.map(row => [row.key, row.value]))) : '';
      else patch.httpRequestQueryParams = pairsToJson(payload);
    }
    const nextMarkers = nextOmitted.map(row => ({ in: location, name: row.key, index: order.get(row.id) ?? order.size }));
    if (omitted.length !== nextMarkers.length || nextMarkers.some((entry, i) => entry.name !== omitted[i].name || entry.index !== omitted[i].index)) {
      patch.httpRequestOmittedParameters = [...markers.filter(entry => entry.in !== location), ...nextMarkers];
    }
    if (Object.keys(patch).length) onUpdate(patch);
  }

  /**
   * Открывает незаполненный выбор без добавления пустого boolean или enum в HTTP-запрос.
   * @param key - Имя параметра, выбранного в коллекции.
   */
  function addParameter(key: string) {
    const row = { id: nanoid(), key, value: '' };
    const hint = hints.get(normalize(key));
    if (hint && !hint.required && (httpValueKind(hint.type).kind === 'boolean' || hint.enumValues?.length)) {
      savePairs([...rows, row], undefined, row.id);
    } else {
      savePairs([...rows, row]);
    }
  }

  return <div className="space-y-2">
    {available.length > 0 && <HttpParameterPicker choices={available}
      label={isHeader ? 'Добавить заголовок из коллекции' : 'Добавить query-параметр из коллекции'}
      onAdd={addParameter} />}
    <KeyValueEditor pairs={rows} onChange={savePairs} getHint={name => hints.get(normalize(name))}
      expandableValues={!isHeader}
      textVariables={textVariables}
      onOmit={row => savePairs(rows, undefined, row.id)}
      isStoredEmpty={id => savedEmpty.has(id)}
      isOmitted={id => omittedIds.has(id)}
      fixedRow={id => {
        const parameter = fixed.get(id);
        if (parameter) return !parameter.required && savedEmpty.has(id) ? 'saved-empty' : 'initial';
        /** Обычная строка не закрепляется среди обязательных параметров. */
        return undefined;
      }}
      keyPlaceholder={isHeader ? 'Content-Type' : 'param'}
      valuePlaceholder={isHeader ? 'application/json' : 'значение'} />
  </div>;
}
