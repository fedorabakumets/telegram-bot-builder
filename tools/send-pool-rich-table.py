"""@fileoverview Разовая отправка таблицы пула через Telegram sendRichMessage без вывода токена."""
import argparse
import json
import re
import tomllib
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


ROWS = [
    ('TorLink_brobot', 'disabled', 300, 102),
    ('TorLink_dbot', 'disabled', 300, 33),
    ('TorLink_obot', 'active', 300, 29),
    ('TorLink_ioBot', 'active', 300, 31),
    ('TorLink_sbot', 'active', 300, 31),
    ('torlink_vbot', 'disabled', 300, 3),
]
CHAT_ID = 1612141295


def request_json(url, payload=None, headers=None):
    """Выполняет один запрос без автоматических повторов и раскрытия секретного URL."""
    data = json.dumps(payload, ensure_ascii=False).encode('utf-8') if payload is not None else None
    request = urllib.request.Request(url, data=data, headers={
        'Content-Type': 'application/json', **(headers or {}),
    })
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            result = json.load(response)
    except urllib.error.HTTPError as error:
        try:
            body = json.load(error)
            detail = body.get('description') or body.get('message') or 'Запрос отклонён'
        except (ValueError, AttributeError):
            detail = 'Запрос отклонён'
        detail = re.sub(r'\d{6,}:[A-Za-z0-9_-]+', '[секрет скрыт]', str(detail))
        raise SystemExit(f'HTTP {error.code}: {detail}') from None
    except (urllib.error.URLError, TimeoutError):
        raise SystemExit('Сетевая ошибка; неизвестный исход отправки нельзя повторять автоматически.') from None
    if result.get('ok') is False:
        raise SystemExit('Telegram отклонил запрос; автоматический повтор не выполнялся.')
    return result


def build_markdown():
    """Формирует настоящую Rich Markdown таблицу с кликабельными именами ботов."""
    lines = [
        '## Пул ботов',
        'Данные из списка от 12.12.2026, 14:33 МСК.',
        '',
        '| Бот | Статус | Лимит | Выдано |',
        '|:----|:-------|------:|-------:|',
    ]
    for username, status, limit, issued in ROWS:
        label = username.replace('_', r'\_')
        lines.append(f'| [@{label}](https://t.me/{username}?start=raspred) | {status} | {limit} | {issued} |')
    return '\n'.join(lines)


def main():
    """Получает токен в память, проверяет отправителя и адресата, затем однократно отправляет таблицу."""
    parser = argparse.ArgumentParser(description='Отправка таблицы Xraz_official через Bot API')
    parser.add_argument('--send', action='store_true', help='Однократно отправить подготовленную таблицу')
    args = parser.parse_args()
    config = tomllib.loads((Path.home() / '.codex' / 'config.toml').read_text(encoding='utf-8'))
    server = config['mcp_servers']['botcraft-builder-prod']
    origin = urllib.parse.urlsplit(server['url'])
    endpoint = urllib.parse.urlunsplit((origin.scheme, origin.netloc, '/api/projects/13/tokens/11/reveal', '', ''))
    token = request_json(endpoint, headers=server['http_headers'])['value']
    api_root = f'https://api.telegram.org/bot{token}/'
    bot = request_json(api_root + 'getMe', {})['result']
    if bot.get('username', '').lower() != 'torlink_navbot':
        raise SystemExit('Получен токен другого бота; отправка отменена.')
    chat = request_json(api_root + 'getChat', {'chat_id': CHAT_ID})['result']
    if chat.get('username', '').lower() != 'xraz_official' or chat.get('type') != 'private':
        raise SystemExit('Адресат не совпал; отправка отменена.')
    print(json.dumps({'bot': bot['username'], 'recipient': chat['username'], 'rows': len(ROWS)}, ensure_ascii=False))
    if not args.send:
        print('Предварительная проверка завершена; сообщение не отправлялось.')
        return
    result = request_json(api_root + 'sendRichMessage', {
        'chat_id': CHAT_ID,
        'rich_message': {'markdown': build_markdown()},
    })['result']
    rich = result.get('rich_message') or {}
    print(json.dumps({'sent': True, 'message_id': result['message_id'],
                      'block_types': [block.get('type') for block in rich.get('blocks', [])]}, ensure_ascii=False))


if __name__ == '__main__':
    main()
