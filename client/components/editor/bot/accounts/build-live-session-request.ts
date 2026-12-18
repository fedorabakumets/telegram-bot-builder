/**
 * @fileoverview Сборка пути и тела запроса живого подключения Telegram-аккаунта.
 */
import { readTdataFolder } from './read-tdata-folder';
import { readTelegramSessionMetadata, readTelegramSessionUpload } from './telegram-session-upload';

/** Шаг входа по номеру телефона. */
type Stage = 'start' | 'code' | 'password';

/** Данные отправки формы подключения. */
export interface LiveSessionSubmit {
  /** Форма шага; пусто при повторной проверке сохранённой сессии. */
  form?: HTMLFormElement;
  /** Способ: phone, string-session, session, session-json или tdata. */
  kind: string;
  /** Текущий шаг входа по номеру. */
  stage: Stage;
}

/** Запрос к карточке аккаунта. */
export interface LiveSessionRequest {
  /** Хвост пути API карточки. */
  path: string;
  /** Тело POST. Пароль и файлы tdata не сохраняются в sessionStorage. */
  body: Record<string, unknown>;
}

/**
 * Собирает путь и тело шага без записи секретов в хранилище вкладки.
 * @param input - Способ, шаг и форма.
 * @returns Путь и тело запроса.
 */
export async function buildLiveSessionRequest({ form, kind, stage }: LiveSessionSubmit): Promise<LiveSessionRequest> {
  if (!form) return { path: '/auth/verify', body: {} };
  const values = new FormData(form);
  if (kind === 'phone') return phoneRequest(values, stage);
  if (kind === 'tdata') return tdataRequest(form, values);
  return sessionImportRequest(values, kind);
}

/**
 * Тело входа по номеру.
 * @param values - Поля формы.
 * @param stage - Шаг кода или пароля.
 * @returns Путь auth и прежнее тело.
 */
function phoneRequest(values: FormData, stage: Stage): LiveSessionRequest {
  const app = { apiId: String(values.get('apiId') ?? ''), apiHash: String(values.get('apiHash') ?? '') };
  if (stage === 'code') return { path: '/auth/sign-in', body: { code: values.get('code') } };
  if (stage === 'password') return { path: '/auth/sign-in-2fa', body: { password: values.get('password') } };
  return { path: '/auth/send-code', body: { ...app, phone: values.get('phone') } };
}

/**
 * Импорт папки Desktop без API ID и API Hash.
 * @param form - Форма с полем каталога.
 * @param values - Поля формы.
 * @returns Тело kind tdata.
 */
async function tdataRequest(form: HTMLFormElement, values: FormData): Promise<LiveSessionRequest> {
  const folder = form.elements.namedItem('tdataFolder');
  const list = folder instanceof HTMLInputElement && folder.files ? folder.files : [];
  return {
    path: '/import',
    body: {
      kind: 'tdata',
      passcode: String(values.get('tdataPasscode') ?? ''),
      files: await readTdataFolder(list),
    },
  };
}

/**
 * Прежнее тело импорта строки или файла сессии.
 * @param values - Поля формы.
 * @param kind - Способ импорта.
 * @returns Тело с API ID и API Hash.
 */
async function sessionImportRequest(values: FormData, kind: string): Promise<LiveSessionRequest> {
  const app = { apiId: String(values.get('apiId') ?? ''), apiHash: String(values.get('apiHash') ?? '') };
  const withFile = kind === 'session' || kind === 'session-json';
  const body = {
    kind,
    ...app,
    ...(withFile
      ? {
          fileBase64: await readTelegramSessionUpload(values.get('session')),
          metadata: kind === 'session-json' ? await readTelegramSessionMetadata(values.get('metadata')) : undefined,
        }
      : { sessionString: values.get('sessionString') }),
  };
  return { path: '/import', body };
}
