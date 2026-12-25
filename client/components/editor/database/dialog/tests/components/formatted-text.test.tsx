/**
 * @fileoverview Тесты для компонента FormattedText
 * Проверяет парсинг HTML и рендеринг форматирования
 * @module tests/components/formatted-text.test
 *
 * @description
 * Для тестирования React-компонентов используется @testing-library/react
 * Запуск: npx vitest run client/components/editor/database/dialog/tests/components/formatted-text.test.tsx
 */

/// <reference types="vitest/globals" />

import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { FormattedText } from '../../components/formatted-text';

/** Единый парсер помещает текст внутрь span, а оформление и ссылки задаёт их родителям. */
describe('FormattedText', () => {
  describe('Рендеринг базового текста', () => {
    it('должен рендерить простой текст для бота', () => {
      render(<FormattedText text="Привет мир" messageType="bot" />);
      
      const textElement = screen.getByText('Привет мир');
      expect(textElement).toBeInTheDocument();
      expect(textElement.parentElement).toHaveClass('text-sm', 'whitespace-pre-wrap', 'break-words');
    });

    it('должен рендерить простой текст для пользователя', () => {
      render(<FormattedText text="Привет мир" messageType="user" />);
      
      const textElement = screen.getByText('Привет мир');
      expect(textElement).toBeInTheDocument();
    });

    it('не создаёт пустой пузырь для null текста', () => {
      const { container } = render(<FormattedText text={null} messageType="bot" />);
      expect(container).toBeEmptyDOMElement();
    });

    it('не создаёт пустой пузырь для undefined текста', () => {
      const { container } = render(<FormattedText text={undefined} messageType="bot" />);
      expect(container).toBeEmptyDOMElement();
    });

    it('не создаёт пустой пузырь для пустой строки', () => {
      const { container } = render(<FormattedText text="" messageType="bot" />);
      expect(container).toBeEmptyDOMElement();
    });

    it('не создаёт пустой пузырь для строки с пробелами', () => {
      const { container } = render(<FormattedText text="   " messageType="bot" />);
      expect(container).toBeEmptyDOMElement();
    });
  });

  describe('Форматирование текста', () => {
    it('должен рендерить жирный текст', () => {
      render(<FormattedText text="<b>Жирный</b>" messageType="bot" />);
      
      const boldElement = screen.getByText('Жирный');
      expect(boldElement.closest('strong')).toHaveClass('font-bold');
    });

    it('должен рендерить жирный текст с тегом strong', () => {
      render(<FormattedText text="<strong>Жирный</strong>" messageType="bot" />);
      
      const boldElement = screen.getByText('Жирный');
      expect(boldElement.closest('strong')).toHaveClass('font-bold');
    });

    it('должен рендерить курсив', () => {
      render(<FormattedText text="<i>Курсив</i>" messageType="bot" />);
      
      const italicElement = screen.getByText('Курсив');
      expect(italicElement.closest('em')).toHaveClass('italic');
    });

    it('должен рендерить курсив с тегом em', () => {
      render(<FormattedText text="<em>Курсив</em>" messageType="bot" />);
      
      const italicElement = screen.getByText('Курсив');
      expect(italicElement.closest('em')).toHaveClass('italic');
    });

    it('должен рендерить подчёркнутый текст', () => {
      render(<FormattedText text="<u>Подчёркнутый</u>" messageType="bot" />);
      
      const underlineElement = screen.getByText('Подчёркнутый');
      expect(underlineElement.closest('.underline')).toHaveClass('underline');
    });

    it('должен рендерить зачёркнутый текст', () => {
      render(<FormattedText text="<s>Зачёркнутый</s>" messageType="bot" />);
      
      const strikeElement = screen.getByText('Зачёркнутый');
      expect(strikeElement.closest('.line-through')).toHaveClass('line-through');
    });

    it('должен рендерить зачёркнутый текст с тегом del', () => {
      render(<FormattedText text="<del>Зачёркнутый</del>" messageType="bot" />);
      
      const strikeElement = screen.getByText('Зачёркнутый');
      expect(strikeElement.closest('.line-through')).toHaveClass('line-through');
    });

    it('должен рендерить код', () => {
      render(<FormattedText text="<code>console.log()</code>" messageType="bot" />);
      
      const codeElement = screen.getByText('console.log()');
      expect(codeElement.closest('code, pre')).toHaveClass('font-mono');
    });

    it('должен рендерить pre', () => {
      render(<FormattedText text="<pre>Предварительно</pre>" messageType="bot" />);
      
      const preElement = screen.getByText('Предварительно');
      expect(preElement.closest('code, pre')).toHaveClass('font-mono');
    });
  });

  describe('Ссылки', () => {
    it('должен рендерить ссылку с href', () => {
      render(<FormattedText text='<a href="https://example.com">Ссылка</a>' messageType="bot" />);
      
      const linkElement = screen.getByText('Ссылка');
      expect(linkElement.closest('a')).toHaveAttribute('href', 'https://example.com');
      expect(linkElement.closest('a')).toHaveAttribute('target', '_blank');
      expect(linkElement.closest('a')).toHaveAttribute('rel', 'noopener noreferrer');
    });

    it('должен рендерить ссылку без href', () => {
      render(<FormattedText text='<a>Ссылка без href</a>' messageType="bot" />);
      
      const linkElement = screen.getByText('Ссылка без href');
      expect(linkElement.closest('a')).toBeNull();
      expect(screen.queryByRole('link')).toBeNull();
    });
  });

  describe('Переносы строк', () => {
    it('должен обрабатывать br', () => {
      render(<FormattedText text="Строка 1<br>Строка 2" messageType="bot" />);
      
      const first = screen.getByText('Строка 1');
      expect(first.nextElementSibling?.tagName).toBe('BR');
      expect(first.nextElementSibling?.nextElementSibling).toBe(screen.getByText('Строка 2'));
    });

    it('должен обрабатывать br/', () => {
      render(<FormattedText text="Строка 1<br/>Строка 2" messageType="bot" />);
      
      const first = screen.getByText('Строка 1');
      expect(first.nextElementSibling?.tagName).toBe('BR');
      expect(first.nextElementSibling?.nextElementSibling).toBe(screen.getByText('Строка 2'));
    });
  });

  describe('Вложенное форматирование', () => {
    it('должен обрабатывать вложенные теги', () => {
      render(
        <FormattedText 
          text="<b>Жирный <i>и курсив</i></b>" 
          messageType="bot" 
        />
      );
      
      const boldElement = screen.getByText('Жирный');
      expect(boldElement.closest('strong')).toHaveClass('font-bold');
      
      const italicElement = screen.getByText('и курсив');
      expect(italicElement.closest('em')).toHaveClass('italic');
    });

    it('должен обрабатывать несколько тегов', () => {
      render(
        <FormattedText 
          text="<b>Жирный</b> и <i>курсив</i>" 
          messageType="bot" 
        />
      );
      
      expect(screen.getByText('Жирный').closest('strong')).toHaveClass('font-bold');
      expect(screen.getByText('курсив').closest('em')).toHaveClass('italic');
    });
  });

  /** Проверяем, что разметка и подсветка не превращают опасную ссылку в кликабельную. */
  it('подсвечивает текст без восстановления запрещённого адреса', () => {
    render(<FormattedText text='<a href="javascript:void(0)"><b>Адрес</b></a>' messageType="user" highlightTerm="Адрес" />);
    const mark = screen.getByText('Адрес');
    expect(mark.tagName).toBe('MARK');
    expect(mark.closest('strong')).toHaveClass('font-bold');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('рендерит блочный код без вложения в абзац', () => {
    render(<FormattedText text="<pre>пример</pre>" messageType="bot" />);
    const pre = screen.getByText('пример').closest('pre');
    expect(pre).toHaveClass('font-mono', 'whitespace-pre-wrap');
    expect(pre?.closest('p')).toBeNull();
  });

  describe('Стили', () => {
    it('должен применять стили для бота', () => {
      render(<FormattedText text="Текст" messageType="bot" />);
      
      const container = screen.getByText('Текст').closest('.dialog-message-text');
      expect(container).toHaveClass('bg-green-100');
      expect(container).toHaveClass('dark:bg-green-900/50');
    });

    it('должен применять стили для пользователя', () => {
      render(<FormattedText text="Текст" messageType="user" />);
      
      const container = screen.getByText('Текст').closest('.dialog-message-text');
      expect(container).toHaveClass('bg-white');
      expect(container).toHaveClass('dark:bg-[#181818]');
    });
  });
});
