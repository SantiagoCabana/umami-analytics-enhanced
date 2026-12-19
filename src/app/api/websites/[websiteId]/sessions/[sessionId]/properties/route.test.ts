import { expect, test, vi } from 'vitest';
import { GET } from './route';

const { getSessionData } = vi.hoisted(() => ({ getSessionData: vi.fn() }));
vi.mock('@/lib/request', () => ({ parseRequest: async () => ({ auth: {} }) }));
vi.mock('@/permissions', () => ({ canViewWebsiteSection: async () => true }));
vi.mock('@/queries/sql', () => ({ getSessionData }));

test('rejects an invalid session ID without querying the database', async () => {
  const response = await GET(new Request('http://localhost/'), {
    params: Promise.resolve({ websiteId: 'website', sessionId: 'undefined' }),
  });
  expect(response.status).toBe(400);
  expect(getSessionData).not.toHaveBeenCalled();
});
