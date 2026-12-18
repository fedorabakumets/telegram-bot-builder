/** @fileoverview Маршруты подключения сессии Telegram и проверки адреса прокси. */
import type { Express, RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ProjectTelegramInputError } from '../../bots/project-telegram-accounts/input';
import { continueProjectTelegramPhoneAuth, startProjectTelegramPhoneAuth } from '../../bots/project-telegram-accounts/phone-auth';
import { normalizeProjectTelegramProxy, resolveProjectTelegramProxy } from '../../bots/project-telegram-accounts/proxy';
import { readProjectTelegramSessionImport } from '../../bots/project-telegram-accounts/session-import';
import { verifyImportedProjectTelegramSession } from '../../bots/project-telegram-accounts/verify-import';
import { callProjectTelegramBroker, ProjectTelegramBrokerError } from '../../bots/project-telegram-broker-client';
import type { ProjectTelegramSessionInput } from '../../database/project-telegram-account-secrets';
import {
  getProjectTelegramAccount,
  getProjectTelegramAccountSecrets, ProjectTelegramSessionReplacementError, setProjectTelegramAccountSession,
} from '../../database/project-telegram-accounts-store';
import { getOwnerIdFromRequest } from '../../telegram/auth-middleware';
import { handleConnection, type ConnectionScope } from './handle-account-connection';
import { exportAccountTdata } from './export-account-tdata';
import { readAccountConnectionInfo } from './account-connection-info';
import { readAccountAuthorizations } from './account-authorizations';
import { revokeAccountAuthorizations } from './revoke-account-authorizations';
import { readProxyCountry } from './proxy-country';
import { saveTelegramProfilePhone } from '../../database/save-telegram-profile-phone';
import { checkAccountSpam } from './check-account-spam';
import { checkProxyConnection } from './check-proxy-connection';
const path = '/api/projects/:projectId/telegram-accounts/:accountId';

/**
 * Записывает сессию и возвращает только публичную карточку.
 * @param scope - Идентификаторы проекта и аккаунта.
 * @param session - Секрет для серверного хранилища.
 * @returns Обновлённая карточка или null при удалении аккаунта.
 */
async function saveConnection(scope: ConnectionScope, session: ProjectTelegramSessionInput) {
  const account = await setProjectTelegramAccountSession(scope.projectId, scope.accountId, session);
  return account ? { ok: true, stage: 'done', account } : null;
}

/**
 * Регистрирует операции подключения с учётом паузы аккаунта.
 * @param app - Приложение Express.
 * @param access - Проверка доступа к проекту и доступности функции.
 * @param manager - Проверка прав управления аккаунтом.
 */
export function registerProjectTelegramAccountConnectionRoutes(app: Express, access: RequestHandler, manager: RequestHandler) {
  const limit = rateLimit({ windowMs: 60_000, limit: 10, keyGenerator: req => String(getOwnerIdFromRequest(req)),
    message: { ok: false, message: 'Подождите минуту перед повторной попыткой' }, standardHeaders: 'draft-8', legacyHeaders: false });
  const scoped = [access, manager, limit];
  app.get(`${path}/proxy-country`, scoped, readProxyCountry);
  app.post(`${path}/spam-check`, scoped, checkAccountSpam);
  app.post(`${path}/proxy/check-connection`, scoped, checkProxyConnection);
  app.post(`${path}/export-tdata`, scoped, exportAccountTdata);
  app.post(`${path}/connection-info`, scoped, readAccountConnectionInfo);
  app.post(`${path}/authorizations`, scoped, readAccountAuthorizations);
  app.post(`${path}/authorizations/revoke`, scoped, revokeAccountAuthorizations);
  app.post(`${path}/auth/send-code`, scoped, handleConnection(async (scope, body) => {
    const account = await getProjectTelegramAccountSecrets(scope.projectId, scope.accountId);
    if (!account) return null;
    if (account.session) throw new ProjectTelegramSessionReplacementError();
    return { ok: true, ...await startProjectTelegramPhoneAuth(scope.key, body, account.proxy) };
  }));
  /**
   * Обрабатывает проверку кода или второго фактора.
   * @param step - Подтверждаемый этап авторизации.
   * @returns Обработчик продолжения входа.
   */
  const continueAuth = (step: 'code' | 'password') => handleConnection(async (scope, body) => {
    const result = await continueProjectTelegramPhoneAuth(scope.key, step, body);
    return result.stage === 'done' ? saveConnection(scope, result.session) : { ok: true, stage: 'password' };
  });
  app.post(`${path}/auth/sign-in`, scoped, continueAuth('code'));
  app.post(`${path}/auth/sign-in-2fa`, scoped, continueAuth('password'));
  app.post(`${path}/import`, scoped, handleConnection(async (scope, body) => {
    const stored = await saveConnection(scope, await readProjectTelegramSessionImport(body));
    return stored ? verifyImportedProjectTelegramSession(scope.projectId, scope.accountId) : null;
  }));
  app.post(`${path}/auth/verify`, scoped, handleConnection(scope =>
    verifyImportedProjectTelegramSession(scope.projectId, scope.accountId)));
  app.post(`${path}/profile`, scoped, handleConnection(async (scope) => {
    const account = await getProjectTelegramAccount(scope.projectId, scope.accountId);
    if (!account) return null;
    if (account.status !== 'connected') throw new ProjectTelegramInputError('Сначала подтвердите сессию Telegram.');
    const secrets = await getProjectTelegramAccountSecrets(scope.projectId, scope.accountId);
    if (!secrets?.session) return null;
    const { apiId, apiHash, sessionString } = secrets.session;
    try {
      const profile = await callProjectTelegramBroker('verify', {
        accountId: scope.accountId, apiId: Number(apiId), apiHash, sessionString, proxy: secrets.proxy, includeProfile: true,
      });
      /** Брокер может вернуть профиль без номера телефона. */
      if (profile && typeof profile === 'object' && 'phone' in profile) {
        await saveTelegramProfilePhone(scope.projectId, scope.accountId, sessionString, profile.phone);
      }
      return profile;
    } catch (error) {
      if (!(error instanceof ProjectTelegramBrokerError)) throw error;
      throw new ProjectTelegramInputError('Не удалось получить профиль из Telegram.');
    }
  }));
  app.post(`${path}/proxy/test`, scoped, handleConnection(async (_scope, body) => {
    const proxy = normalizeProjectTelegramProxy(body);
    if (!proxy) throw new ProjectTelegramInputError('Укажите параметры прокси.');
    await resolveProjectTelegramProxy(proxy);
    return { ok: true, message: 'Публичный адрес прокси проверен. Соединение не устанавливалось.' };
  }));
}
