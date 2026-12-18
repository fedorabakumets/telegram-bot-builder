/** @fileoverview Независимые прокси проекта с зашифрованными параметрами подключения. */
CREATE TABLE IF NOT EXISTS project_telegram_proxies (
  id serial PRIMARY KEY,
  project_id integer NOT NULL REFERENCES bot_projects(id) ON DELETE CASCADE,
  secret text NOT NULL
);
CREATE INDEX IF NOT EXISTS project_telegram_proxies_project_idx ON project_telegram_proxies(project_id);
