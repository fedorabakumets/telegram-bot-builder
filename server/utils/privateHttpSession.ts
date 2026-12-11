/** @fileoverview Правила выдачи HTTP-сессий при прямых подключениях по приватному IPv4. */

import { BlockList, isIPv4, type Socket } from 'node:net';

/** Приватные диапазоны IPv4, в пределах которых можно разрешить HTTP-сессию. */
const privateNetworks = ([['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16]] as const)
  .map(([address, prefix]) => {
    const addresses = new BlockList();
    addresses.addSubnet(address, prefix);
    return { addresses, prefix };
  });

/**
 * Проверяет, что адрес или подсеть целиком входят в приватный диапазон IPv4.
 * @param address - Адрес IPv4.
 * @param prefix - Длина префикса, по умолчанию для одного адреса.
 * @returns Входит ли диапазон в одну из приватных сетей.
 */
function isPrivateNetwork(address: string, prefix = 32): boolean {
  return isIPv4(address) && privateNetworks.some(network =>
    prefix >= network.prefix && network.addresses.check(address));
}

/**
 * Разрешает прямой HTTP в dev и ограничивает сетевых клиентов заданной подсетью, если она указана.
 * @param hostHeader - Адрес панели из заголовка Host.
 * @param socket - Адреса и порт фактического TCP-соединения.
 * @returns Разрешена ли HTTP-сессия на прямом соединении.
 */
export function allowsPrivateHttpSession(
  hostHeader: string | undefined,
  { localAddress, localPort, remoteAddress }: Pick<Socket, 'localAddress' | 'localPort' | 'remoteAddress'>,
): boolean {
  const cidr = process.env.COOKIE_HTTP_ALLOWED_CIDR?.trim();
  const development = process.env.NODE_ENV === 'development';
  if ((!cidr && !development) || !localAddress || !localPort || !remoteAddress) return false;

  const panelAddress = localAddress.replace(/^::ffff:/i, '');
  const clientAddress = remoteAddress.replace(/^::ffff:/i, '');
  if (!isPrivateNetwork(panelAddress) || !isPrivateNetwork(clientAddress)) return false;
  if (hostHeader !== `${panelAddress}:${localPort}` && !(localPort === 80 && hostHeader === panelAddress)) return false;
  if (!cidr) return true;
  if (!development && process.env.HOST?.trim() !== panelAddress) return false;

  const [, network, rawPrefix] = cidr.match(/^([^/]+)\/([1-9]\d?)$/) ?? [];
  const prefix = Number(rawPrefix);
  if (!network || prefix > 32 || !isPrivateNetwork(network, prefix)) return false;

  const allowedClients = new BlockList();
  allowedClients.addSubnet(network, prefix);
  return allowedClients.check(clientAddress);
}
