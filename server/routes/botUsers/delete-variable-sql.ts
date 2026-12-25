/** @fileoverview Удаление полей карточки под блокировкой строки без чтения устаревшего снимка. */

/**
 * Возвращает объект, в том числе из сохранённой строки JSON, не меняя простой текст.
 * @param expr - Константное SQL-выражение, возвращающее значение JSONB.
 * @returns SQL без повторной сериализации чисел средствами JavaScript.
 */
function asObject(expr: string) {
  return `CASE WHEN jsonb_typeof(${expr}) = 'object' THEN ${expr}
    WHEN jsonb_typeof(${expr}) = 'string' AND (${expr} #>> '{}') IS JSON OBJECT
      AND pg_input_is_valid(${expr} #>> '{}', 'jsonb') THEN (${expr} #>> '{}')::jsonb END`;
}

/**
 * Удаляет один вложенный дубль либо набор полей FSM с сохранением формата хранения.
 * @param patch - Операция над проверенным объектом JSONB.
 * @returns Скорректированное значение того же типа.
 */
function changeObject(patch: string) {
  return `CASE WHEN jsonb_typeof(v) = 'string' THEN to_jsonb((${patch})::text) ELSE ${patch} END`;
}

/** Во вложенном словаре диалога удаляем и точное имя, и путь к тому же ответу. */
const fsmPatch = `CASE WHEN strpos($4,'.') > 0 AND
  jsonb_typeof(obj -> split_part($4,'.',1)) = 'object'
  AND obj #> string_to_array($4,'.') IS NOT NULL
  THEN (obj - keys) #- string_to_array($4,'.') ELSE obj - keys END`;

/** Параметры запроса — проект, токен, пользователь и ключ (null означает все переменные). */
export const deleteVariableSql = `
  WITH locked AS (
    SELECT user_data AS data FROM bot_users AS u
    WHERE project_id=$1 AND token_id=$2 AND user_id=$3 AND jsonb_typeof(user_data)='object'
      AND EXISTS (SELECT 1 FROM bot_tokens t WHERE t.id=u.token_id AND t.project_id=u.project_id)
    FOR UPDATE
  ), fields AS (
    SELECT k, v, ${asObject('v')} AS obj
    FROM locked, jsonb_each(data) AS vars(k,v)
  ), removed AS (
    SELECT ARRAY(
      SELECT k FROM fields
      WHERE k NOT IN ('__fsm_state__','__fsm_data__') AND (
        $4::text IS NULL OR k=$4 OR (
          starts_with(k, $4 || '.') AND
          (SELECT obj FROM fields WHERE k=$4) #> string_to_array(substr(k,length($4)+2),'.') = v
        )
      )
      UNION SELECT $4 WHERE $4::text IS NOT NULL
    ) AS keys
  ), keep AS (
    SELECT k, CASE
      WHEN k='__fsm_data__' AND obj IS NOT NULL AND (obj ?| keys OR obj #> string_to_array($4,'.') IS NOT NULL)
        THEN ${changeObject(fsmPatch)}
      WHEN k NOT IN ('__fsm_state__','__fsm_data__') AND obj IS NOT NULL AND starts_with($4,k || '.')
        AND obj #> string_to_array(substr($4,length(k)+2),'.') IS NOT NULL
        THEN ${changeObject("obj #- string_to_array(substr($4,length(k)+2),'.')")}
      ELSE v END AS value
    FROM fields, removed WHERE NOT(k = ANY(keys))
  )
  UPDATE bot_users AS u SET user_data =
    (SELECT COALESCE(jsonb_object_agg(k,value),'{}'::jsonb) FROM keep)
  FROM locked, removed WHERE u.project_id=$1 AND u.token_id=$2 AND u.user_id=$3
  RETURNING removed.keys
`;
