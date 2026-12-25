/**
 * @fileoverview Интеграционные тесты для потока отправки сообщений
 * Проверяет отправку сообщений, обновление списка, обработку ошибок и валидацию
 * @module tests/integration/message-send-flow.test
 */

/// <reference types="vitest/globals" />

import '@testing-library/jest-dom';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DialogPanel } from '../../dialog-panel';
import type { UserBotData } from '@shared/schema';
import React from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';

// ============================================
// Глобальные моки хуков
// ============================================

let mockBotData = { bot: null, isLoading: false };
let mockUserListData = { users: [], isLoading: false };
let mockSendMessageMutate = vi.fn();
let mockSendMessageIsPending = false;
let mockSendNodeData = { mutate: vi.fn(), isPending: false };
let mockProjectData = { project: null, isLoading: false, isError: false, refetch: vi.fn() };

function setMockBotData(data: any) { mockBotData = data; }
function setMockUserListData(data: any) { mockUserListData = data; }
function setMockSendMessage(data: { mutate: any; isPending: boolean }) { 
  mockSendMessageMutate = data.mutate;
  mockSendMessageIsPending = data.isPending;
}
function setMockSendNodeData(data: any) { mockSendNodeData = data; }
function setMockProjectData(data: any) { mockProjectData = data; }

vi.mock('../../hooks/use-bot-data', () => ({
  useBotData: vi.fn(() => mockBotData),
}));

vi.mock('@/components/editor/database/user-details/hooks/useUserList', () => ({
  useUserList: vi.fn(() => mockUserListData),
}));

vi.mock('../../hooks/use-send-message', () => ({
  useSendMessage: vi.fn(() => ({
    mutate: mockSendMessageMutate,
    isPending: mockSendMessageIsPending,
  })),
}));

vi.mock('../../hooks/use-send-node', () => ({
  useSendNode: vi.fn(() => mockSendNodeData),
}));

vi.mock('../../hooks/use-project-data', () => ({
  useProjectData: vi.fn(() => mockProjectData),
}));

vi.mock('../../utils/node-utils', () => ({
  collectNodesFromProjectData: vi.fn(() => []),
}));

vi.mock('@/components/editor/properties/utils/node-formatters', () => ({
  formatNodeDisplay: vi.fn((node) => node?.data?.name || 'Node'),
}));

// Моки для UI компонентов
vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ref, className, 'data-testid': dataTestId }: any) => (
    <div ref={ref} data-testid={dataTestId} className={className}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <div data-testid="separator" className="separator" />,
}));

vi.mock('../../components/dialog-header', () => ({
  DialogHeader: ({ user, onClose }: any) => (
    <div data-testid="dialog-header">
      <span data-testid="user-name">{user?.firstName || 'User'}</span>
      <button data-testid="button-close-dialog-panel" onClick={onClose}>Close</button>
    </div>
  ),
}));

vi.mock('../../components/empty-dialog', () => ({
  EmptyDialog: () => <div data-testid="empty-dialog-messages">No messages</div>,
}));

vi.mock('../../components/loading-messages', () => ({
  LoadingMessages: () => <div data-testid="loading-messages">Loading...</div>,
}));

/** Подменяем только редактор, проверяя очистку и отправку в настоящем DialogInput. */
vi.mock('@/components/editor/inline-rich/compact-inline-editor', () => ({
  CompactInlineEditor: ({ value, onChange }: React.ComponentProps<typeof import('@/components/editor/inline-rich/compact-inline-editor').CompactInlineEditor>) => (
    <div data-testid="dialog-input">
      <textarea data-testid="dialog-input-field" value={value} onChange={event => onChange(event.target.value)} />
    </div>
  ),
}));

vi.mock('../../components/node-sender', () => ({
  NodeSender: () => <div data-testid="node-sender">Node Sender</div>,
}));

vi.mock('../../components/message-bubble', () => ({
  MessageBubble: ({ message, index }: any) => (
    <div 
      data-testid={`dialog-message-${message.messageType}-${index}`}
      data-message-id={message.id}
    >
      {message.messageText}
    </div>
  ),
}));

vi.mock('../../components/no-user-selected', () => ({
  NoUserSelected: () => <div data-testid="no-user-selected">No user selected</div>,
}));

/** Подменяем транспорт подписки, оставляя объединение сообщений в реальном хуке. */
vi.mock('@/lib/shared-terminal-ws', () => ({ subscribeSharedTerminalWs: () => () => {} }));

// Моки для matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// ============================================
// Вспомогательные функции
// ============================================

function createTestUser(overrides: Partial<UserBotData> = {}): UserBotData {
  return {
    userId: '123',
    firstName: 'Иван',
    lastName: 'Иванов',
    userName: 'ivanov',
    ...overrides,
  } as UserBotData;
}

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        queryFn: async () => [],
        retry: false,
        staleTime: 60 * 1000,
      },
    },
  });
}

function createWrapper() {
  const queryClient = createTestQueryClient();
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}><TooltipProvider>{children}</TooltipProvider></QueryClientProvider>
  );
}

// ============================================
// Setup и teardown
// ============================================

/** История загружается по сети независимо от данных выбранного пользователя. */
afterEach(() => { vi.unstubAllGlobals(); });
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
  vi.clearAllMocks();
  localStorage.clear();

  setMockBotData({ bot: null, isLoading: false });
  setMockUserListData({ users: [], isLoading: false });
  setMockSendMessage({ mutate: vi.fn(), isPending: false });
  setMockSendNodeData({ mutate: vi.fn(), isPending: false });
  setMockProjectData({ project: null, isLoading: false, isError: false, refetch: vi.fn() });
});

// ============================================
// Тесты потока отправки сообщений
// ============================================

describe('MessageSendFlow Integration', () => {
  const defaultProps = {
    projectId: 1,
    user: createTestUser(),
    onClose: vi.fn(),
    onSelectUser: vi.fn(),
  };

  describe('1. Отправка сообщения', () => {
    it('должен вызывать mutate при клике на кнопку отправки', () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      fireEvent.change(input, { target: { value: 'Тестовое сообщение' } });
      fireEvent.click(screen.getByTestId('dialog-panel-button-send'));

      expect(mockMutate).toHaveBeenCalledWith({ messageText: 'Тестовое сообщение', mediaUrls: [], buttons: [], buttonsPerRow: 0 });
    });

    it('должен очищать поле после отправки', () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      fireEvent.change(input, { target: { value: 'Test' } });
      fireEvent.click(screen.getByTestId('dialog-panel-button-send'));

      expect(input).toHaveValue('');
    });
  });

  describe('2. Валидация сообщений', () => {
    it('не должен отправлять пустое сообщение', () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      fireEvent.click(screen.getByTestId('dialog-panel-button-send'));

      expect(mockMutate).not.toHaveBeenCalled();
    });

    it('не должен отправлять сообщение с пробелами', () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      fireEvent.change(input, { target: { value: '   ' } });
      fireEvent.click(screen.getByTestId('dialog-panel-button-send'));

      expect(mockMutate).not.toHaveBeenCalled();
    });

    it('должен блокировать кнопку для пустого сообщения', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const sendButton = screen.getByTestId('dialog-panel-button-send');
      expect(sendButton).toBeDisabled();
    });

    it('должен разблокировать кнопку при вводе текста', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      const sendButton = screen.getByTestId('dialog-panel-button-send');

      fireEvent.change(input, { target: { value: 'Test' } });
      expect(sendButton).not.toBeDisabled();
    });
  });

  describe('3. Клавиатурная отправка с кнопки', () => {
    /**
     * jsdom не создаёт click по Enter. Передаём событие активации кнопки с detail=0,
     * как при клавиатурном вводе, и проверяем отсутствие блокировки действия.
     */
    function activateSend() {
      const button = screen.getByRole('button', { name: 'Отправить' });
      expect(button).toBeInstanceOf(HTMLButtonElement);
      expect(button).toBeEnabled();
      button.focus();
      expect(button).toHaveFocus();
      expect(fireEvent.keyDown(button, { key: 'Enter' })).toBe(true);
      fireEvent.click(button, { detail: 0 });
    }

    it('должен отправлять сообщение по Enter с кнопки, сохраняя переносы строк в редакторе', () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      fireEvent.change(input, { target: { value: 'Test\nmessage' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(mockMutate).not.toHaveBeenCalled();
      expect(input).toHaveValue('Test\nmessage');
      activateSend();
      expect(mockMutate).toHaveBeenCalledTimes(1);

      expect(mockMutate).toHaveBeenCalledWith({ messageText: 'Test\nmessage', mediaUrls: [], buttons: [], buttonsPerRow: 0 });
    });

    it('должен очищать поле после клавиатурной активации кнопки', () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      fireEvent.change(input, { target: { value: 'Test message' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(mockMutate).not.toHaveBeenCalled();
      activateSend();

      expect(input).toHaveValue('');
    });

    it('не должен отправлять пустое сообщение при нажатии Enter', () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      expect(screen.getByTestId('dialog-panel-button-send')).toBeDisabled();
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(mockMutate).not.toHaveBeenCalled();
    });

    it('не должен отправлять при Enter когда isPending=true', () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: true });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      fireEvent.change(input, { target: { value: 'Test message' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(mockMutate).not.toHaveBeenCalled();
    });
  });

  describe('4. Индикатор отправки (isPending)', () => {
    it('должен показывать индикатор отправки во время отправки', () => {
      setMockSendMessage({ mutate: vi.fn(), isPending: true });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const sendButton = screen.getByTestId('dialog-panel-button-send');
      expect(sendButton).toHaveTextContent('Отправка…');
    });

    it('должен блокировать кнопку во время отправки', () => {
      setMockSendMessage({ mutate: vi.fn(), isPending: true });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const sendButton = screen.getByTestId('dialog-panel-button-send');
      expect(sendButton).toBeDisabled();
    });

    it('должен блокировать кнопку когда isPending=true даже с текстом', () => {
      setMockSendMessage({ mutate: vi.fn(), isPending: true });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      const sendButton = screen.getByTestId('dialog-panel-button-send');

      fireEvent.change(input, { target: { value: 'Test' } });
      expect(sendButton).toBeDisabled();
    });
  });

  describe('5. Специальные символы и emoji', () => {
    it('должен отправлять сообщения с специальными символами', () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      const specialText = 'Test <>&"\' message';
      fireEvent.change(input, { target: { value: specialText } });
      fireEvent.click(screen.getByTestId('dialog-panel-button-send'));

      expect(mockMutate).toHaveBeenCalledWith({ messageText: specialText, mediaUrls: [], buttons: [], buttonsPerRow: 0 });
    });

    it('должен отправлять сообщения с emoji', () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      const emojiText = 'Hello 👋 World 🌍!';
      fireEvent.change(input, { target: { value: emojiText } });
      fireEvent.click(screen.getByTestId('dialog-panel-button-send'));

      expect(mockMutate).toHaveBeenCalledWith({ messageText: emojiText, mediaUrls: [], buttons: [], buttonsPerRow: 0 });
    });

    it('должен отправлять длинные сообщения', () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      const longText = 'A'.repeat(1000);
      fireEvent.change(input, { target: { value: longText } });
      fireEvent.click(screen.getByTestId('dialog-panel-button-send'));

      expect(mockMutate).toHaveBeenCalledWith({ messageText: longText, mediaUrls: [], buttons: [], buttonsPerRow: 0 });
    });
  });

  describe('6. Множественные отправки', () => {
    it('должен позволять отправлять несколько сообщений подряд', () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      const sendButton = screen.getByTestId('dialog-panel-button-send');

      // Первое сообщение
      fireEvent.change(input, { target: { value: 'Message 1' } });
      fireEvent.click(sendButton);

      expect(mockMutate).toHaveBeenCalledWith({ messageText: 'Message 1', mediaUrls: [], buttons: [], buttonsPerRow: 0 });

      // Второе сообщение
      fireEvent.change(input, { target: { value: 'Message 2' } });
      fireEvent.click(sendButton);

      expect(mockMutate).toHaveBeenCalledWith({ messageText: 'Message 2', mediaUrls: [], buttons: [], buttonsPerRow: 0 });
    });
  });
});
