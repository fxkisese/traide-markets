import { useQuery, useMutation } from '@tanstack/react-query';
import { base44, getProfiles } from '../api/base44Client';
import { useToast } from '../components/ui/toast';

export function useEntityList(name, { sort = '-created_date', filter, limit, enabled = true, refetchInterval, refetchOnWindowFocus } = {}) {
  return useQuery({
    queryKey: ['entity', name, sort, filter ? JSON.stringify(filter) : null, limit],
    queryFn: () => (filter ? base44.entities[name].filter(filter, sort, limit) : base44.entities[name].list(sort, limit)),
    enabled,
    refetchInterval,
    ...(refetchOnWindowFocus != null && { refetchOnWindowFocus }),
  });
}

export function useEntityMutations(name, { successMsg } = {}) {
  const toast = useToast();
  const onError = (e) => (e?.sandbox
    ? toast({ title: 'Practice only', description: e.message, tone: 'blue' }) // a guided tour is running (src/guide/sandbox.js)
    : toast({ title: 'Something went wrong', description: e.message, tone: 'rose' }));
  const create = useMutation({
    mutationFn: (data) => base44.entities[name].create(data),
    onSuccess: () => successMsg?.create && toast({ title: successMsg.create, tone: 'emerald' }),
    onError,
  });
  const update = useMutation({
    mutationFn: ({ id, data }) => base44.entities[name].update(id, data),
    onSuccess: () => successMsg?.update && toast({ title: successMsg.update, tone: 'blue' }),
    onError,
  });
  const remove = useMutation({
    mutationFn: (id) => base44.entities[name].delete(id),
    onSuccess: () => successMsg?.delete && toast({ title: successMsg.delete, tone: 'slate' }),
    onError,
  });
  return { create, update, remove };
}

export function useAI(task, context, { enabled = true, key = [] } = {}) {
  return useQuery({
    queryKey: ['ai', task, ...key],
    queryFn: () => base44.integrations.Core.InvokeLLM({ task, context }),
    enabled,
    staleTime: 60_000,
    // A new key (e.g. fresh prices) keeps the last answer on screen until the new one is ready.
    placeholderData: (prev) => prev,
  });
}

/** Public display names for a list of emails: { [email]: { full_name, username, profile_picture } }. */
export function useProfiles(emails = []) {
  const list = [...new Set(emails.filter(Boolean).map((e) => e.toLowerCase()))].sort();
  const { data = {} } = useQuery({ queryKey: ['profiles', list.join(',')], queryFn: () => getProfiles(list), enabled: list.length > 0, staleTime: 5 * 60_000 });
  return data;
}
