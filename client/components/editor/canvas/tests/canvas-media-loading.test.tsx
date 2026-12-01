/** @fileoverview Ленивые изображения холста, прежние fallback и отсутствие повторного превью одного файла. */
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { Node } from '@/types/bot';
import { CanvasNode } from '../canvas-node/canvas-node';
import { ImageAttachment } from '../canvas-node/image-attachment';
import { MediaAttachmentsPreview } from '../canvas-node/media-attachments-preview';

/**
 * Создаёт минимальный узел с заданными полями медиа без загрузки внешних данных.
 * @param data - Свойства вложений.
 * @returns Узел канваса.
 */
function node(data: Record<string, unknown>): Node {
  return { id: 'media', type: 'message', position: { x: 0.25, y: 1.75 }, data: { buttons: [], ...data } } as unknown as Node;
}
/**
 * Проверяет нативную отложенную загрузку без навязывания размеров исходному изображению.
 * @param image - Настоящий элемент превью.
 */
function lazy(image: HTMLImageElement) {
  expect(image.getAttribute('loading')).toBe('lazy');
  expect(image.getAttribute('decoding')).toBe('async');
  expect(image.getAttribute('width')).toBeNull(); expect(image.getAttribute('height')).toBeNull();
  expect(image.style.aspectRatio).toBe('');
}
afterEach(cleanup);

it('legacy-превью грузится лениво и сохраняет fallback и обновление адреса после ошибки', () => {
  const view = render(<ImageAttachment node={node({ imageUrl: '/uploads/28/original.jpg' })} />);
  const image = view.container.querySelector('img')!;
  lazy(image); fireEvent.error(image);
  expect(image.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
  view.rerender(<ImageAttachment node={node({ imageUrl: '/uploads/28/replacement.jpg' })} />);
  expect(image.getAttribute('src')).toBe('/uploads/28/replacement.jpg'); lazy(image);
});
it('изображение URL, Telegram file_id и обложка получают lazy/async без изменения адресов', () => {
  const telegram = JSON.stringify({ __type: 'file_id', mediaType: 'photo', fileIdsByToken: { 8: 'file-owner-8' } });
  const source = node({ attachedMedia: ['/uploads/28/a.jpg', telegram, '/uploads/28/a.mp4'],
    attachedMediaThumbnails: { '/uploads/28/a.mp4': '/uploads/28/cover.jpg' },
  });
  const original = JSON.stringify(source);
  const view = render(<MediaAttachmentsPreview node={source} projectId={28} />);
  const images = Array.from(view.container.querySelectorAll('img'));
  expect(images).toHaveLength(3); images.forEach(lazy);
  expect(images.map(image => image.getAttribute('src'))).toEqual([
    '/uploads/28/a.jpg', '/api/projects/28/telegram-file?fileId=file-owner-8&tokenId=8', '/uploads/28/cover.jpg',
  ]);
  expect(JSON.stringify(source)).toBe(original);
});
it('ошибка URL сохраняет SVG fallback, ошибка Telegram скрывает недоступное фото', () => {
  const telegram = JSON.stringify({ __type: 'file_id', mediaType: 'photo', fileIdsByToken: { 8: 'file-owner-8' } });
  const view = render(<MediaAttachmentsPreview node={node({ attachedMedia: ['/uploads/28/a.jpg', telegram] })} projectId={28} />);
  const [url, file] = view.container.querySelectorAll('img');
  fireEvent.error(url); fireEvent.error(file);
  expect(url.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
  expect(file.style.display).toBe('none');
});
it('видео сохраняет обложку до клика и прежний metadata-режим после него', () => {
  const view = render(<MediaAttachmentsPreview node={node({ attachedMedia: ['/uploads/28/a.mp4'],
    attachedMediaThumbnails: { '/uploads/28/a.mp4': '/uploads/28/cover.jpg' },
  })} />);
  const cover = view.container.querySelector('img')!; lazy(cover);
  expect(view.container.querySelector('video')).toBeNull();
  fireEvent.error(cover); expect(cover.style.display).toBe('none');
  fireEvent.click(cover.parentElement!);
  const video = view.container.querySelector('video')!;
  expect(video.getAttribute('src')).toBe('/uploads/28/a.mp4#t=0.1');
  expect(video.getAttribute('preload')).toBe('metadata');
});
it('настоящий CanvasNode не монтирует два img для одного legacy и отображаемого attached URL', () => {
  const source = node({ imageUrl: '/uploads/28/a.jpg', attachedMedia: ['/uploads/28/a.jpg'] });
  const original = JSON.stringify(source);
  const view = render(<CanvasNode node={source} projectId={28} />);
  expect(view.container.querySelectorAll('img[src="/uploads/28/a.jpg"]')).toHaveLength(1);
  expect(JSON.stringify(source)).toBe(original);
});
it('разные legacy и attached фотографии остаются двумя самостоятельными превью', () => {
  const view = render(<CanvasNode node={node({ imageUrl: '/uploads/28/a.jpg', attachedMedia: ['/uploads/28/b.jpg'] })} />);
  expect(Array.from(view.container.querySelectorAll('img')).map(image => image.getAttribute('src')))
    .toEqual(['/uploads/28/a.jpg', '/uploads/28/b.jpg']);
});
it.each(['/api/projects/28/telegram-file?fileId=x&tokenId=8', 'https://example.test/no-extension',
  'data:image/png;base64,AAAA', '/uploads/28/photo.png?cache=1'])(
  'не удаляет единственное legacy-превью, когда attached renderer не показывает изображение %s', imageUrl => {
    const view = render(<CanvasNode node={node({ imageUrl, attachedMedia: [imageUrl] })} />);
    const images = view.container.querySelectorAll('img');
    expect(images).toHaveLength(1); expect(images[0].getAttribute('src')).toBe(imageUrl); lazy(images[0]);
  },
);
it('keyboard cap не скрывает legacy фото, совпадающее только со вторым неотображаемым вложением', () => {
  const view = render(<CanvasNode node={node({ imageUrl: '/uploads/28/a.jpg',
    attachedMedia: ['/uploads/28/b.jpg', '/uploads/28/a.jpg'], keyboardType: 'inline',
  })} />);
  expect(Array.from(view.container.querySelectorAll('img')).map(image => image.getAttribute('src')))
    .toEqual(['/uploads/28/a.jpg', '/uploads/28/b.jpg']);
});
it('переменные остаются текстовыми placeholders без сетевого img', () => {
  const source = node({ imageUrl: '{user.avatar}', attachedMedia: ['{chat.photo}'] });
  const view = render(<CanvasNode node={source} />);
  expect(view.container.querySelector('img')).toBeNull();
  expect(view.container.textContent).toContain('{user.avatar}');
  expect(view.container.textContent).toContain('{chat.photo}');
});
