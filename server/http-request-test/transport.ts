/** @fileoverview Однократный ручной HTTP-запрос к закреплённому публичному адресу с общим дедлайном. */
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';
import { HTTP_TEST_BODY_LIMIT, HTTP_TEST_HEADER_LIMIT, HttpTestTransportError, prepareHttpTest, resolveHttpTestAddress } from './transport-policy';

export { HttpTestTransportError } from './transport-policy';

/** Уже собранный HTTP-запрос из настроек редактора. */
export interface HttpTestTransportRequest {
  /** Абсолютный адрес запроса. */
  url: string;
  /** HTTP-метод. */
  method: string;
  /** Пользовательские заголовки без служебных полей транспорта. */
  headers?: Readonly<Record<string, string>>;
  /** Сериализованное тело запроса. */
  body?: string;
  /** Желаемый таймаут с учётом времени DNS и чтения ответа. */
  timeoutMs?: number;
}

/** Полученный исходный HTTP-ответ без перехода по перенаправлениям. */
export interface HttpTestTransportResult {
  /** Код ответа сервера. */
  status: number;
  /** Текст UTF-8 в пределах лимита либо пустая строка при превышении. */
  body: string;
  /** Тип данных из заголовка ответа. */
  contentType: string;
  /** Признак превышения лимита, запрещающий использование неполного тела. */
  truncated: boolean;
}

/**
 * Читает до 128 КиБ и закрывает поток сразу после превышения лимита.
 * @param response - Полученный ответ единственного исходящего запроса.
 * @param method - Метод запроса для учёта отсутствующего тела у HEAD.
 * @returns Ответ с безопасным признаком превышения размера.
 */
async function readHttpTestResponse(response: http.IncomingMessage, method: string): Promise<HttpTestTransportResult> {
  const status = response.statusCode ?? 0;
  const base = { status, contentType: response.headers['content-type'] ?? '', body: '', truncated: false };
  if (method === 'HEAD' || status === 204 || status === 304) { response.destroy(); return base; }
  if (Number(response.headers['content-length']) > HTTP_TEST_BODY_LIMIT) {
    response.destroy();
    return { ...base, truncated: true };
  }
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of response) {
    length += chunk.length;
    if (length > HTTP_TEST_BODY_LIMIT) { response.destroy(); return { ...base, truncated: true }; }
    chunks.push(chunk);
  }
  return { ...base, body: Buffer.concat(chunks, length).toString('utf8') };
}

/**
 * Выполняет один запрос по подготовленному IP, сохраняя исходное имя для Host и проверки TLS.
 * @param input - Исходящие данные операции.
 * @param prepared - Проверенный URL и заголовки.
 * @param signal - Общий сигнал остановки на всех этапах.
 * @returns Ограниченный по размеру ответ либо ошибку соединения.
 */
async function requestOnce(input: HttpTestTransportRequest, prepared: ReturnType<typeof prepareHttpTest>, signal: AbortSignal) {
  const { url, hostname, headers } = prepared;
  const target = await resolveHttpTestAddress(hostname);
  signal.throwIfAborted();
  const secure = url.protocol === 'https:';
  return new Promise<HttpTestTransportResult>((resolve, reject) => {
    const req = (secure ? https : http).request({
      hostname: target.address, family: target.family, port: url.port || undefined, agent: false, signal,
      method: input.method, path: url.pathname + url.search, headers, maxHeaderSize: HTTP_TEST_HEADER_LIMIT,
      ...(secure ? { rejectUnauthorized: true, servername: isIP(hostname) ? '' : hostname } : {}),
    }, response => { readHttpTestResponse(response, input.method).then(resolve, reject); });
    req.once('error', reject);
    req.once('upgrade', (response, socket) => {
      socket.destroy();
      resolve({ status: response.statusCode ?? 101, contentType: '', body: '', truncated: false });
    });
    req.end(input.body);
  });
}

/**
 * Выполняет публичный HTTP(S)-запрос с единым ограничением времени, включая разрешение DNS.
 * @param input - Настройки одного ручного запуска.
 * @param cancellation - Необязательный сигнал отмены от вызывающего обработчика.
 * @returns Код, тип и ограниченное тело ответа без журналирования запроса.
 */
export async function runHttpTestTransport(input: HttpTestTransportRequest, cancellation?: AbortSignal): Promise<HttpTestTransportResult> {
  const prepared = prepareHttpTest(input);
  if (cancellation?.aborted) throw new HttpTestTransportError('ABORTED');
  const deadline = new AbortController();
  const timeoutMs = Math.min(15_000, Math.max(1, Number.isFinite(input.timeoutMs) ? input.timeoutMs! : 10_000));
  const timer = setTimeout(() => deadline.abort(), timeoutMs);
  const signal = cancellation ? AbortSignal.any([deadline.signal, cancellation]) : deadline.signal;
  let onAbort: () => void;
  const stopped = new Promise<never>((_, reject) => {
    onAbort = () => reject(new HttpTestTransportError(deadline.signal.aborted ? 'TIMEOUT' : 'ABORTED'));
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try { return await Promise.race([stopped, requestOnce(input, prepared, signal)]); }
  catch (error) {
    if (error instanceof HttpTestTransportError) throw error;
    throw new HttpTestTransportError('NETWORK_ERROR');
  } finally { clearTimeout(timer); signal.removeEventListener('abort', onAbort!); }
}
