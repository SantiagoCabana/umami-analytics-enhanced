import { expect, test, vi } from 'vitest';
import { useSessionDataQuery } from './useSessionDataQuery';

const { useQuery, get } = vi.hoisted(() => ({ useQuery: vi.fn(), get: vi.fn() }));
vi.mock('../useApi', () => ({ useApi: () => ({ useQuery, get }) }));

test('only enables property requests when both identifiers are present', () => {
  useSessionDataQuery('website', undefined);
  expect(useQuery.mock.lastCall?.[0].enabled).toBe(false);
  useSessionDataQuery('website', 'session');
  expect(useQuery.mock.lastCall?.[0].enabled).toBe(true);
});
