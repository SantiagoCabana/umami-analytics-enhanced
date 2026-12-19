import { useApi } from '../useApi';

export function useSessionDataQuery(websiteId: string, sessionId: string | undefined) {
  const { get, useQuery } = useApi();

  return useQuery({
    queryKey: ['session:data', { websiteId, sessionId }],
    enabled: Boolean(websiteId && sessionId),
    queryFn: () => {
      return get(`/websites/${websiteId}/sessions/${sessionId}/properties`, { websiteId });
    },
  });
}
