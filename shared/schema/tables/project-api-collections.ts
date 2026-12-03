/** @fileoverview Описания API и их индекс для каталога проекта. */
import { integer, jsonb, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import type { CollectionOperation } from '../../api-collections/types';
import { botProjects } from './bot-projects';

/** Удаление проекта также удаляет все его коллекции. */
export const projectApiCollections = pgTable('project_api_collections', {
  /** Идентификатор записи внутри каталога. */
  id: uuid('id').primaryKey(),
  /** Владелец ресурса на уровне проекта. */
  projectId: integer('project_id').notNull().references(() => botProjects.id, { onDelete: 'cascade' }),
  /** Отпечаток файла для защиты от повторной вставки. */
  fingerprint: text('fingerprint').notNull(),
  /** Имя из описания API. */
  title: text('title').notNull(),
  /** Версия описываемого сервиса. */
  apiVersion: text('api_version').notNull(),
  /** Версия спецификации OpenAPI. */
  openapiVersion: text('openapi_version').notNull(),
  /** Число распознанных операций. */
  operationCount: integer('operation_count').notNull(),
  /** Шаблоны адресов серверов. */
  servers: jsonb('servers').$type<string[]>().notNull(),
  /** Предупреждения, доступные в предпросмотре. */
  warnings: jsonb('warnings').$type<string[]>().notNull(),
  /** Вычисленные операции для показа в каталоге. */
  operations: jsonb('operations').$type<CollectionOperation[]>().notNull(),
  /** Документ для переноса вместе с проектом после очистки. */
  document: jsonb('document').$type<Record<string, unknown>>().notNull(),
  /** Время создания коллекции. */
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [unique('project_api_collections_fingerprint').on(table.projectId, table.fingerprint)]);
