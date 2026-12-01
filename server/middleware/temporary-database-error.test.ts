/** @fileoverview Проверка временных ошибок PostgreSQL без сокрытия дефектов SQL и прав доступа. */
import { describe, expect, it, vi } from 'vitest';
import type { Response } from 'express';
import { isTemporaryDatabaseError, sendTemporaryDatabaseError } from './temporary-database-error';

describe('временные отказы БД', () => {
  it.each(['ECONNRESET', 'ECONNREFUSED', '53300', '57P01', '08006'])('распознаёт %s внутри ORM cause', code => {
    expect(isTemporaryDatabaseError({ cause: { code, message: 'postgres://private:secret@db' } })).toBe(true);
  });
  it.each(['timeout exceeded when trying to connect', 'Connection terminated unexpectedly', 'Connection terminated due to connection timeout'])(
    'распознаёт отказ pg без кода: %s', message => expect(isTemporaryDatabaseError(new Error(message))).toBe(true),
  );
  it.each(['23505', '42601', '42501', '28P01'])('сохраняет постоянную ошибку %s для штатной обработки', code => {
    expect(isTemporaryDatabaseError({ cause: { code, message: 'timeout SELECT private' } })).toBe(false);
  });
  it('ограничивает обход циклической причины и не раскрывает детали ответа', () => {
    const error: { /** Причина для проверки цикла. */ cause?: unknown } = {};
    error.cause = error;
    expect(isTemporaryDatabaseError(error)).toBe(false);
    const res = { headersSent: false, set: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
    expect(sendTemporaryDatabaseError({ cause: { code: '53300', message: 'SQL secret' } }, res as unknown as Response)).toBe(true);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.set).toHaveBeenCalledWith('Retry-After', '5');
    expect(JSON.stringify(res.json.mock.calls)).not.toContain('secret');
  });
});
