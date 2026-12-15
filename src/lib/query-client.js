import { QueryClient } from '@tanstack/react-query';
import { onDataChange } from '../api/base44Client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 },
  },
});

// Any local write invalidates queries for that entity, matching Base44 realtime behaviour.
onDataChange((entity) => {
  // '*' = many tables changed at once (import, reset to demo data).
  queryClient.invalidateQueries(entity === '*' ? { queryKey: ['entity'] } : { queryKey: ['entity', entity] });
  if (entity === 'User') queryClient.invalidateQueries({ queryKey: ['me'] });
});
