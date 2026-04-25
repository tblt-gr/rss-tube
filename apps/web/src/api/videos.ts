import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'

export function useUpdateVideoPosition() {
  return useMutation({
    mutationFn: ({ videoId, position }: { videoId: number; position: number }) =>
      api.patch<void>(`/videos/${videoId}/position`, { position }),
    onError: (err) => {
      if (import.meta.env.DEV) console.warn('[useUpdateVideoPosition] failed:', err)
    },
  })
}

export function useLikeVideo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (videoId: number) => api.post<void>(`/videos/${videoId}/like`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useUnlikeVideo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (videoId: number) => api.delete<void>(`/videos/${videoId}/like`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}
