/** @fileoverview Проверка реального экспорта через Python на синтетической сессии. */
import { expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { exportTdata } from '../../bots/project-telegram-accounts/tdata-export';
import { encodeTelegramSession } from '../../bots/project-telegram-accounts/session-format';
import { readTdataSessionImport } from '../../bots/project-telegram-accounts/tdata-import';

/**
 * Читает файлы первого уровня папки tdata, как при выборе распакованного каталога в браузере.
 * @param archive - ZIP синтетической сессии
 * @returns Файлы в нижнем регистре с содержимым base64
 */
function importFiles(archive: Buffer): Array<{ /** Имя без каталогов. */ name: string; /** Байты файла. */ fileBase64: string }> {
  const script = [
    'import base64,io,json,sys,zipfile',
    'z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))',
    'files=[n for n in z.namelist() if n.startswith("tdata/") and n.count("/")==1 and not n.endswith("/")]',
    'print(json.dumps([{"name":n.split("/")[1].lower(),"fileBase64":base64.b64encode(z.read(n)).decode()} for n in files]))',
  ].join(';');
  const output = execFileSync(process.env.PYTHON_PATH || (process.platform === 'win32' ? 'python' : 'python3'),
    ['-X', 'utf8', '-c', script], { input: archive, timeout: 20_000, windowsHide: true });
  return JSON.parse(output.toString('utf8'));
}

it('получает ZIP от Python через stdin и stdout без файлов с секретами', async () => {
  const session = encodeTelegramSession(2, '149.154.167.51', 443, Buffer.alloc(256, 15));
  const archive = await exportTdata(session, '4294967296', 'тестовый пароль');
  expect(archive.subarray(0, 4).toString('hex')).toBe('504b0304');
  expect(archive.includes(Buffer.from('key_datas'))).toBe(true);
  expect(archive.includes(Buffer.from('D877F783D5D3EF8Cs'))).toBe(true);
  expect(archive.includes(Buffer.from('D877F783D5D3EF8C/maps'))).toBe(true);
  expect(archive.includes(Buffer.from('8d777f385d3dfec8'))).toBe(false);
  expect(archive.includes(Buffer.from(session))).toBe(false);
  expect(archive.includes(Buffer.from('тестовый пароль'))).toBe(false);
});

it('отклоняет повреждённую сессию до запуска Python', () => {
  expect(() => exportTdata('повреждено', '42', '')).toThrow('Telethon');
});

it('повторно импортирует Desktop tdata после нормализации регистра и поддерживает safe-суффиксы', async () => {
  const session = encodeTelegramSession(2, '149.154.167.51', 443, Buffer.alloc(256, 27));
  const files = importFiles(await exportTdata(session, '4294967296', ''));
  expect(files.map(file => file.name)).toEqual(['key_datas', 'd877f783d5d3ef8cs']);
  for (const suffix of ['s', '0', '1']) {
    const renamed = files.map(file => ({ ...file, name: file.name === 'key_datas' ? file.name : file.name.slice(0, 16) + suffix }));
    const restored = await readTdataSessionImport({ passcode: '', files: renamed });
    expect(restored.sessionString).toBe(session);
    expect(restored.apiId).toBe('2040');
    expect(restored.sessionKind).toBe('tdata');
  }
}, 30_000);
