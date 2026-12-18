/**
 * @fileoverview Проверка отбора файлов сессии из папки Telegram Desktop.
 */
import { expect, it } from 'vitest';
import { readTdataFolder } from './read-tdata-folder';
import { encodeTelegramUploadBase64 } from './telegram-session-upload';

/**
 * Собирает файл с коротким или вложенным путём.
 * @param relativePath - Путь внутри выбора каталога.
 * @param content - Байты в обычном буфере, совместимом с File, или текст.
 * @returns Файл с webkitRelativePath.
 */
function folderFile(relativePath: string, content: string | Uint8Array<ArrayBuffer>) {
  const file = new File([content], relativePath.split('/').pop() ?? relativePath);
  Object.defineProperty(file, 'webkitRelativePath', { value: relativePath });
  return file;
}

it('берёт только key_datas и файл сессии в корне папки', async () => {
  const wide = new Uint8Array(9000).fill(97);
  const result = await readTdataFolder([
    folderFile('tdata/key_datas', 'k'),
    folderFile('tdata/0123456789ABCDEFs', wide),
    folderFile('tdata/user_data/0123456789abcdef', 'cache'),
    folderFile('tdata/emoji/aaaaaaaaaaaaaaaa', 'emoji'),
    folderFile('tdata/dumps/bbbbbbbbbbbbbbbb', 'dump'),
    folderFile('tdata/extra/nested/ccccccccccccccc', 'deep'),
    folderFile('user_data/key_datas', 'other'),
    folderFile('tdata/notes.txt', 'note'),
  ]);
  expect(result).toEqual([
    { name: 'key_datas', fileBase64: btoa('k') },
    { name: '0123456789abcdefs', fileBase64: encodeTelegramUploadBase64(wide) },
  ]);
});

it('сообщает, если в папке нет key_datas', async () => {
  const files = Array.from({ length: 25 }, (_, index) => folderFile(`tdata/${index.toString(16).padStart(16, '0')}`, 'x'));
  await expect(readTdataFolder(files)).rejects.toThrow('В папке нет файла key_datas.');
});

it('берёт настоящий файл аккаунта Desktop и пропускает крупный хешированный кэш', async () => {
  const result = await readTdataFolder([
    folderFile('tdata/key_datas', 'keys'),
    folderFile('tdata/D877F783D5D3EF8Cs', 'account'),
    folderFile('tdata/A7FDF864FBC10B77s', 'second'),
    folderFile('tdata/F8806DD0C461824F0', 'safe0'),
    folderFile('tdata/F8806DD0C461824F1', 'safe1'),
    folderFile('tdata/F39F531550F37565s', new Uint8Array(2 * 1024 * 1024)),
    folderFile('tdata/0A916BFA43E25B2Fs', 'cache'),
  ]);
  expect(result).toEqual([
    { name: 'key_datas', fileBase64: btoa('keys') },
    { name: 'd877f783d5d3ef8cs', fileBase64: btoa('account') },
    { name: 'a7fdf864fbc10b77s', fileBase64: btoa('second') },
    { name: 'f8806dd0c461824f0', fileBase64: btoa('safe0') },
    { name: 'f8806dd0c461824f1', fileBase64: btoa('safe1') },
  ]);
});

it('отклоняет слишком большую папку сессии', async () => {
  const tooLarge = 'Папка tdata слишком большая. Нужны только key_datas и файлы сессии, без кэша.';
  const many = [folderFile('tdata/key_datas', 'k')];
  for (let index = 0; index < 24; index += 1) many.push(folderFile(`tdata/${index.toString(16).padStart(16, 'a')}`, 'x'));
  await expect(readTdataFolder(many)).rejects.toThrow(tooLarge);
  await expect(readTdataFolder([folderFile('tdata/key_datas', new Uint8Array(1024 * 1024 + 1))])).rejects.toThrow(tooLarge);
  const heavy = [
    folderFile('tdata/key_datas', new Uint8Array(1024 * 1024)),
    folderFile('tdata/0123456789abcdef', new Uint8Array(1024 * 1024)),
    folderFile('tdata/abcdef0123456789', new Uint8Array(1)),
  ];
  await expect(readTdataFolder(heavy)).rejects.toThrow(tooLarge);
});
