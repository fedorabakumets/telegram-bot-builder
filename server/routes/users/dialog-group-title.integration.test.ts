/** @fileoverview Проверка названий групп в общем списке и при выборе конкретного бота. */
import { expect, it } from 'vitest';
import { createImportTestDatabase } from './import-users-test-database';
import { buildGroupsSelectSql, groupChatTypesSql } from '../botUsers/dialogListKind';

/** Устаревшие общие строки не размножают сообщения, переименование видно только у своего бота. */
it('показывает новое имя группы и выбирает общую карточку только без собственной', async () => {
  const db = createImportTestDatabase();
  try {
    await db.setup();
    await db.pool.query(`
      ALTER TABLE bot_messages ADD COLUMN chat_id text, ADD COLUMN created_at timestamptz DEFAULT now(),
        ADD COLUMN message_text text;
      CREATE TABLE bot_groups(id serial, project_id integer, token_id integer, group_id text,
        name text, avatar_url text, updated_at timestamptz DEFAULT now());
      INSERT INTO bot_messages(project_id,token_id,chat_id,chat_type)
        VALUES (1,9,'-111','supergroup'),(1,10,'-111','supergroup');
      INSERT INTO bot_groups(project_id,token_id,group_id,name)
        VALUES (1,NULL,'-111','Общее'),(1,9,'-111','Первое'),(2,9,'-111','Чужое');
    `);
    const sql = buildGroupsSelectSql(groupChatTypesSql('groups'));
    expect((await db.pool.query(sql, [1, 9])).rows[0].firstName).toBe('Первое');
    await db.pool.query("UPDATE bot_groups SET name='Новое' WHERE project_id=1 AND token_id=9");
    const { rows } = await db.pool.query(sql, [1, null]);
    expect(rows).toHaveLength(2);
    expect(rows).toContainEqual(expect.objectContaining({ tokenId: 9, firstName: 'Новое', interactionCount: 1 }));
    expect(rows).toContainEqual(expect.objectContaining({ tokenId: 10, firstName: 'Общее', interactionCount: 1 }));
  } finally {
    await db.cleanup();
  }
});
