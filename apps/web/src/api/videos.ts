import { useMutation } from '@tanstack/react-query'
import type { Video } from '@shared/schemas/video.schema'
import { api } from '@/lib/api'

export function useUpdateVideoPosition() {
  return useMutation({
    mutationFn: ({ videoId, position }: { videoId: number; position: number }) =>
      api.patch<Video>(`/videos/${videoId}/position`, { position }),
  })
}
