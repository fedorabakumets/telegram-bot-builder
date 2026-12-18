/** @fileoverview Хранит выбор полей встроенных операций без копирования общей схемы API. */
CREATE TABLE IF NOT EXISTS project_builtin_api_fields (
  project_id integer NOT NULL REFERENCES bot_projects(id) ON DELETE CASCADE,
  collection_id uuid NOT NULL,
  path text NOT NULL,
  method text NOT NULL,
  fields jsonb NOT NULL CHECK (jsonb_typeof(fields) = 'array'),
  PRIMARY KEY (project_id, collection_id, path, method)
);
