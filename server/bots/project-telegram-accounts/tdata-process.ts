/**
 * @fileoverview Запуск разборщика tdata без пароля в аргументах процесса.
 */
import { spawn } from 'node:child_process';
import type { ProjectTelegramSessionInput } from '../../database/project-telegram-account-secrets';
import { appPath } from '../../utils/app-root';
import { ProjectTelegramInputError, telegramApiCredentials, telegramInput } from './input';
import { encodeTelegramSession } from './session-format';

/** Публичные параметры клиента Telegram Desktop: без них сессия из tdata не принимается. */
const desktopApiId = '2040';
const desktopApiHash = 'b18441a1ff607e10a989891a5462e627';
const sessionMessage = 'В папке tdata не найдена сессия.';

/**
 * Переводит код разборщика в текст для интерфейса.
 * @param code - Поле error.
 * @returns Сообщение ошибки.
 */
function failureMessage(code: unknown): string {
  if (code === 'passcode_required') {
    return 'Укажите локальный пароль Telegram Desktop. Если пароль не задан, оставьте поле пустым.';
  }
  if (code === 'passcode_invalid') return 'Неверный локальный пароль Telegram Desktop.';
  return sessionMessage;
}

/**
 * Собирает сессию Telethon из одной строки JSON.
 * @param raw - Stdout процесса.
 * @returns Секрет для записи.
 */
function sessionFromReply(raw: string): ProjectTelegramSessionInput {
  let reply: Record<string, unknown>;
  try { reply = JSON.parse(raw) as Record<string, unknown>; }
  catch { throw new ProjectTelegramInputError(sessionMessage); }
  if (!reply || typeof reply !== 'object' || Array.isArray(reply) || reply.ok !== true) {
    throw new ProjectTelegramInputError(failureMessage(telegramInput(reply).error));
  }
  const key = typeof reply.authKey === 'string' ? Buffer.from(reply.authKey, 'base64') : Buffer.alloc(0);
  if (key.toString('base64') !== reply.authKey) throw new ProjectTelegramInputError(sessionMessage);
  return {
    ...telegramApiCredentials(desktopApiId, desktopApiHash), sessionKind: 'tdata',
    sessionString: encodeTelegramSession(reply.dcId, reply.host, reply.port, key),
  };
}

/**
 * Запускает Python и обрывает ожидание через 20 секунд. Пароль только в stdin.
 * @param directory - Временный каталог.
 * @param passcode - Локальный пароль.
 * @returns Строка сессии.
 */
export function runTdataParser(directory: string, passcode: string): Promise<ProjectTelegramSessionInput> {
  const executable = process.env.PYTHON_PATH || (process.platform === 'win32' ? 'python' : 'python3');
  const child = spawn(executable, ['-X', 'utf8', '-u', appPath('server', 'python', 'tdata_session.py')], {
    stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true,
  });
  const chunks: Buffer[] = [];
  let settled = false;
  let timer: ReturnType<typeof setTimeout>;
  return new Promise((resolve, reject) => {
    /** Завершает ожидание один раз и не показывает stderr. */
    const finish = (error: Error | null, value?: ProjectTelegramSessionInput) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(value as ProjectTelegramSessionInput);
    };
    timer = setTimeout(() => {
      child.kill();
      finish(new ProjectTelegramInputError(sessionMessage));
    }, 20_000);
    timer.unref();
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.once('error', () => finish(new ProjectTelegramInputError(sessionMessage)));
    child.stdin.on('error', () => finish(new ProjectTelegramInputError(sessionMessage)));
    child.once('close', () => {
      const line = Buffer.concat(chunks).toString('utf8').split(/\r?\n/).find(item => item.trim()) ?? '';
      try { finish(null, sessionFromReply(line)); }
      catch (error) {
        finish(error instanceof ProjectTelegramInputError ? error : new ProjectTelegramInputError(sessionMessage));
      }
    });
    child.stdin.end(`${JSON.stringify({ directory, passcode })}\n`);
  });
}
