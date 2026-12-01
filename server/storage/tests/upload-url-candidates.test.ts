/** @fileoverview Регрессии адресов загрузок с кириллицей, пробелами и экранированными символами. */
import { describe, expect, it } from 'vitest';
import { uploadUrlCandidates } from '../../routes/media/upload-url-candidates';

describe('варианты URL реестра', () => {
  it('сопоставляет браузерный адрес с исходным русским именем', () => {
    const original = '/uploads/12/2026-06-27/Снимок экрана.png';
    const encoded = encodeURI(original);
    expect(uploadUrlCandidates(encoded)).toEqual([encoded, original]);
  });
  it('оставляет обычный адрес единственным', () => {
    expect(uploadUrlCandidates('/uploads/12/a.mp4')).toEqual(['/uploads/12/a.mp4']);
  });
  it.each(['/uploads/12/%ZZ', '/uploads/12/%2e%2e/a.jpg', '/uploads/12/%00.jpg', '/other/a.jpg'])(
    'отклоняет недопустимый адрес %s', url => expect(uploadUrlCandidates(url)).toEqual([]),
  );
});
