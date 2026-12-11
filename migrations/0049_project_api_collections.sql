/** @fileoverview Создаёт изолированное хранилище импортированных описаний API проекта. */
CREATE TABLE IF NOT EXISTS project_api_collections (
  id uuid PRIMARY KEY,
  project_id integer NOT NULL REFERENCES bot_projects(id) ON DELETE CASCADE,
  fingerprint text NOT NULL,
  title text NOT NULL,
  api_version text NOT NULL,
  openapi_version text NOT NULL,
  operation_count integer NOT NULL,
  servers jsonb NOT NULL,
  warnings jsonb NOT NULL,
  operations jsonb NOT NULL,
  document jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_api_collections_fingerprint UNIQUE (project_id, fingerprint)
);
