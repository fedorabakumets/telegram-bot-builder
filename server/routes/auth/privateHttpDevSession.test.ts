/** @fileoverview Проверки сессионной cookie при прямом сетевом HTTP в режиме разработки. Для сетевых сценариев используются вымышленные IPv4-адреса. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shouldUseSecureSessionCookie } from '../../utils/resolveSessionCookie';

/** Подключение рабочего компьютера к панели по приватному IPv4. */
const request = {
  secure: false,
  headers: { host: '10.0.0.1:5000' },
  socket: { localAddress: '10.0.0.1', localPort: 5000, remoteAddress: '10.0.0.2' },
};

describe('Сессионная cookie по сетевому HTTP в dev', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('HOST', '0.0.0.0');
    vi.stubEnv('COOKIE_HTTP_ALLOWED_CIDR', '');
    vi.stubEnv('COOKIE_SECURE', undefined);
    vi.stubEnv('API_BASE_URL', undefined);
    vi.stubEnv('WEBHOOK_BASE_URL', undefined);
    vi.stubEnv('RAILWAY_PUBLIC_DOMAIN', undefined);
    vi.stubEnv('RAILWAY_STATIC_URL', undefined);
  });

  afterEach(() => vi.unstubAllEnvs());

  it('разрешает прямой HTTP между приватными IPv4 при пустом CIDR', () => {
    expect(shouldUseSecureSessionCookie(request)).toBe(false);
    expect(shouldUseSecureSessionCookie({ ...request, headers: { host: 'dev.example.com:5000' } })).toBe(true);
    expect(shouldUseSecureSessionCookie({
      ...request, headers: { ...request.headers, 'x-forwarded-proto': 'http' },
    })).toBe(true);
    expect(shouldUseSecureSessionCookie({
      ...request, socket: { ...request.socket, remoteAddress: '203.0.113.42' },
    })).toBe(true);
  });

  it('проверяет заданный CIDR даже при прослушивании всех интерфейсов', () => {
    vi.stubEnv('COOKIE_HTTP_ALLOWED_CIDR', '10.0.0.0/24');
    expect(shouldUseSecureSessionCookie(request)).toBe(false);
    expect(shouldUseSecureSessionCookie({
      ...request, socket: { ...request.socket, remoteAddress: '10.0.1.2' },
    })).toBe(true);
    vi.stubEnv('COOKIE_HTTP_ALLOWED_CIDR', '0.0.0.0/0');
    expect(shouldUseSecureSessionCookie(request)).toBe(true);
  });
});
