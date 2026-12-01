/** @fileoverview Панель файлов не подписывается на полный граф проекта ради неиспользуемого результата. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { CodePanel } from './CodePanel';

it('использует переданные данные и не создаёт наблюдатель полного проекта', () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['/api/projects/28'], { id: 28, data: { nodes: [] } });
  const view = render(<QueryClientProvider client={client}>
    <CodePanel botDataArray={[]} projectIds={[28]} projectName="Проверка" selectedFormat="json" />
  </QueryClientProvider>);
  expect(client.getQueryCache().find({ queryKey: ['/api/projects/28'] })?.getObserversCount()).toBe(0);
  view.unmount(); client.clear();
});
