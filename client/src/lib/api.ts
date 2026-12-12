import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch('/api/v1' + path, {
      method,
      signal: AbortSignal.timeout(105000),
      headers: {
        'x-tracepilot-client': 'workspace',
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('The API could not be reached. Check the server and try again.')
  }
  if (res.status === 401 && !path.startsWith('/auth/'))
    window.dispatchEvent(new Event('tracepilot:expired'))
  if (res.status === 204) return undefined as T
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.success) {
    const detail = json?.error?.details?.[0]
    throw new Error(
      (json?.error?.message || 'Unexpected server response.') +
        (detail ? ' ' + detail.field + ' ' + detail.message : ''),
    )
  }
  return json.data
}
export function useRead<T>(path: string, enabled = true) {
  return useQuery({ queryKey: [path], queryFn: () => api<T>(path), enabled, retry: 1 })
}
export function useAction<V, T>(
  action: (v: V) => Promise<T>,
  done?: (data: T) => void,
  deleted = false,
) {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: action,
    onSuccess: (data) => {
      if (deleted) {
        // The detail view is still mounted while the confirmation dialog closes.
        // Mark deleted records stale, and refresh only collection views.
        void cache.invalidateQueries({ refetchType: 'none' })
        void cache.refetchQueries({
          type: 'active',
          predicate: (q) =>
            /^\/(dashboard|analyses|repositories)(\?|$)/.test(String(q.queryKey[0])),
        })
      } else void cache.invalidateQueries()
      done?.(data)
    },
  })
}
