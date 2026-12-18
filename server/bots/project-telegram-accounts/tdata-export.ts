/** @fileoverview Создание архива tdata в памяти без передачи секретов через аргументы процесса. */
import { spawn } from 'node:child_process';
import { appPath } from '../../utils/app-root';
import { ProjectTelegramInputError } from './input';
import { validateTelegramStringSession } from './session-format';

/**
 * Запускает ограниченный по времени экспорт и возвращает бинарный ZIP.
 * @param sessionString - Сохранённая сессия владельца
 * @param userId - Telegram ID владельца
 * @param passcode - Локальный пароль Desktop
 * @returns Архив файлов сессии и карты локального хранилища Telegram Desktop
 */
export function exportTdata(sessionString: string, userId: string, passcode: string): Promise<Buffer> {
  const session = validateTelegramStringSession(sessionString);
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.PYTHON_PATH || (process.platform === 'win32' ? 'python' : 'python3'),
      ['-X', 'utf8', '-u', appPath('server', 'python', 'tdata_export.py')],
      { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;
    /** Завершает операцию один раз, не раскрывая внутренние ошибки процесса. */
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (ok && size > 0) resolve(Buffer.concat(chunks));
      else reject(new ProjectTelegramInputError('Не удалось создать архив tdata.'));
    };
    const timer = setTimeout(() => { child.kill(); finish(false); }, 20_000);
    timer.unref();
    child.stdout.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > 64 * 1024) { child.kill(); finish(false); }
      else chunks.push(chunk);
    });
    child.once('error', () => finish(false));
    child.stdin.on('error', () => finish(false));
    child.once('close', code => finish(code === 0));
    child.stdin.end(JSON.stringify({ sessionString: session, userId, passcode }) + '\n');
  });
}
