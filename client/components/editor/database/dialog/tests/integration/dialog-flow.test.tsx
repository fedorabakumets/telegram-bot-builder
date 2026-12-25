/**
 * @fileoverview Интеграционные тесты для полного потока диалога
 * Проверяет взаимодействие DialogPanel + DialogInput + MessageBubble + DialogHeader
 * @module tests/integration/dialog-flow.test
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

/** Нативный выбор передаёт идентификатор реальному заголовку панели. */
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select data-testid="user-name" value={value} onChange={event => onValueChange(event.target.value)}>{children}</select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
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
      <input data-testid="dialog-input-field" value={value} onChange={event => onChange(event.target.value)} />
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
afterEach(() => { vi.unstubAllGlobals(); localStorage.removeItem('dialog-warning-dismissed'); });
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
  vi.clearAllMocks();
  localStorage.clear();

  setMockBotData({ bot: null, isLoading: false });
  setMockUserListData({ users: [createTestUser()], isLoading: false });
  setMockSendMessage({ mutate: vi.fn(), isPending: false });
  setMockSendNodeData({ mutate: vi.fn(), isPending: false });
  setMockProjectData({ project: null, isLoading: false, isError: false, refetch: vi.fn() });
});

// ============================================
// Тесты полного потока диалога
// ============================================

describe('DialogPanel Integration - Полный поток', () => {
  const defaultProps = {
    projectId: 1,
    user: createTestUser(),
    onClose: vi.fn(),
    onSelectUser: vi.fn(),
  };

  describe('1. Полный поток диалога', () => {
    it('должен показывать полный поток: выбор пользователя → загрузка сообщений → отправка сообщения', async () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      setMockUserListData({
        users: [
          createTestUser(),
          createTestUser({ userId: '456', firstName: 'Петр' }),
        ],
        isLoading: false,
      });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      // Проверяем что заголовок с пользователем отображается
      expect(screen.getByTestId('user-name')).toHaveDisplayValue(/Иван/);

      // Проверяем что поле ввода отображается
      expect(screen.getByTestId('dialog-input')).toBeInTheDocument();

      // Вводим и отправляем сообщение
      const input = screen.getByTestId('dialog-input-field');
      const sendButton = screen.getByTestId('dialog-panel-button-send');

      fireEvent.change(input, { target: { value: 'Новое сообщение' } });
      fireEvent.click(sendButton);

      expect(mockMutate).toHaveBeenCalledWith({ messageText: 'Новое сообщение', mediaUrls: [], buttons: [], buttonsPerRow: 0 });
    });

    it('должен очищать поле ввода после отправки сообщения', async () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const input = screen.getByTestId('dialog-input-field');
      const sendButton = screen.getByTestId('dialog-panel-button-send');

      fireEvent.change(input, { target: { value: 'Тестовое сообщение' } });
      fireEvent.click(sendButton);

      // После отправки поле должно очиститься
      expect(input).toHaveValue('');
    });
  });

  describe('2. Взаимодействие компонентов', () => {
    it('должен координировать DialogPanel + DialogInput + MessageBubble', async () => {
      const mockMutate = vi.fn();
      setMockSendMessage({ mutate: mockMutate, isPending: false });

      vi.mocked(fetch).mockImplementation(async url => Response.json(String(url).includes('/users/123/messages?') ? [
        { id: 12, messageType: 'user', messageText: 'Вопрос', userId: '123', createdAt: '2026-01-01T10:00:00Z' },
      ] : []));
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      expect(await screen.findByTestId('dialog-message-user-0')).toHaveTextContent('Вопрос');
      expect(screen.getByText('Диалог')).toBeInTheDocument();
      expect(screen.getByTestId('dialog-input')).toBeInTheDocument();
      expect(screen.getByTestId('dialog-messages-scroll-area')).toBeInTheDocument();

      // Отправляем сообщение
      const input = screen.getByTestId('dialog-input-field');
      fireEvent.change(input, { target: { value: 'Test message' } });
      fireEvent.click(screen.getByTestId('dialog-panel-button-send'));

      expect(mockMutate).toHaveBeenCalled();
    });

    it('должен координировать DialogHeader + DialogPanel (выбор пользователя)', () => {
      const mockOnSelectUser = vi.fn();
      setMockUserListData({
        users: [
          createTestUser(),
          createTestUser({ userId: '456', firstName: 'Петр' }),
        ],
        isLoading: false,
      });

      render(
        <DialogPanel {...defaultProps} onSelectUser={mockOnSelectUser} />,
        { wrapper: createWrapper() }
      );

      const selectButton = screen.getByTestId('user-name');
      fireEvent.change(selectButton, { target: { value: '456' } });

      expect(mockOnSelectUser).toHaveBeenCalledWith(createTestUser({ userId: '456', firstName: 'Петр' }));
    });
  });

  describe('3. Состояния загрузки', () => {
    it('должен показывать EmptyDialog когда нет сообщений', async () => {
      // Устанавливаем users чтобы не было loading состояния
      setMockUserListData({ users: [createTestUser()], isLoading: false });
      
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      expect(await screen.findByTestId('empty-dialog-messages')).toBeInTheDocument();
    });

    it('должен показывать индикатор отправки (isPending)', () => {
      setMockUserListData({ users: [createTestUser()], isLoading: false });
      setMockSendMessage({ mutate: vi.fn(), isPending: true });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const sendButton = screen.getByTestId('dialog-panel-button-send');
      expect(sendButton).toBeDisabled();
      expect(sendButton).toHaveTextContent('Отправка…');
    });
  });

  describe('4. Навигация', () => {
    it('должен вызывать onClose при клике на кнопку закрытия', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const closeButton = screen.getByTestId('button-close-dialog-panel');
      fireEvent.click(closeButton);

      expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
    });

    it('должен вызывать onSelectUser при выборе другого пользователя', () => {
      const mockOnSelectUser = vi.fn();
      const user2 = createTestUser({ userId: '456', firstName: 'Петр' });
      
      setMockUserListData({
        users: [defaultProps.user, user2],
        isLoading: false,
      });

      render(
        <DialogPanel {...defaultProps} onSelectUser={mockOnSelectUser} />,
        { wrapper: createWrapper() }
      );

      const selectButton = screen.getByTestId('user-name');
      fireEvent.change(selectButton, { target: { value: '456' } });

      expect(mockOnSelectUser).toHaveBeenCalledWith(createTestUser({ userId: '456', firstName: 'Петр' }));
    });

    it('должен обновлять заголовок при выборе пользователя', () => {
      const user2 = createTestUser({ userId: '456', firstName: 'Мария' });
      
      setMockUserListData({
        users: [defaultProps.user, user2],
        isLoading: false,
      });

      const { rerender } = render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('user-name')).toHaveDisplayValue(/Иван/);

      rerender(<DialogPanel {...defaultProps} user={user2} />);
      expect(screen.getByTestId('user-name')).toHaveDisplayValue(/Мария/);
    });
  });

  describe('Предупреждение в заголовке', () => {
    /** Открывает панель и возвращает доступную с клавиатуры кнопку предупреждения. */
    function renderWarning() {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      return screen.getByRole('button', { name: 'Панель в разработке' });
    }

    it('показывает предупреждение при первом открытии', () => {
      expect(renderWarning()).toBeVisible();
      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('старый флаг закрытия баннера не скрывает подсказку', async () => {
      localStorage.setItem('dialog-warning-dismissed', 'true');
      fireEvent.focus(renderWarning());
      expect(await screen.findByRole('tooltip')).toHaveTextContent('Отправка, отображение и сохранение сообщений могут работать некорректно');
    });

    it('закрывает подсказку при потере фокуса без записи в хранилище', async () => {
      const trigger = renderWarning();
      fireEvent.focus(trigger);
      expect(await screen.findByRole('tooltip')).toBeInTheDocument();
      fireEvent.blur(trigger);
      expect(screen.queryByRole('tooltip')).toBeNull();
      expect(localStorage.getItem('dialog-warning-dismissed')).toBeNull();
    });

    it('позволяет вновь открыть предупреждение после закрытия по Escape', async () => {
      const trigger = renderWarning();
      fireEvent.focus(trigger);
      await screen.findByRole('tooltip');
      fireEvent.keyDown(trigger, { key: 'Escape' });
      expect(screen.queryByRole('tooltip')).toBeNull();
      fireEvent.blur(trigger);
      fireEvent.focus(trigger);
      expect(await screen.findByRole('tooltip')).toHaveTextContent('Панель в разработке');
    });
  });

  describe('6. Работа с разными пользователями', () => {
    it('должен отображать разные имена пользователей', () => {
      const user1 = createTestUser({ firstName: 'Алексей' });
      const user2 = createTestUser({ firstName: 'Мария', userId: '456' });
      setMockUserListData({ users: [user1, user2], isLoading: false });

      const { rerender } = render(<DialogPanel {...defaultProps} user={user1} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('user-name')).toHaveDisplayValue(/Алексей/);

      rerender(<DialogPanel {...defaultProps} user={user2} />);
      expect(screen.getByTestId('user-name')).toHaveDisplayValue(/Мария/);
    });
  });

  describe('7. Edge cases', () => {
    it('должен работать с undefined onSelectUser', () => {
      const props = {
        projectId: 1,
        user: createTestUser(),
        onClose: vi.fn(),
      };
      expect(() => render(<DialogPanel {...props} />, { wrapper: createWrapper() })).not.toThrow();
    });

    it('должен работать с пустым списком пользователей', () => {
      setMockUserListData({ users: [], isLoading: false });
      expect(() => render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() })).not.toThrow();
    });
  });
});
