import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { z } from 'zod'
import { createPlayerQueueSlice } from '@/stores/player-queue-slice'
import { createPlayerSlice } from '@/stores/player-slice'
import { PLAYER_STATE, type PlayerStore } from '@/stores/player-store.types'

const PersistedPlayerSchema = z
  .object({
    currentPosition: z.number().int().nonnegative().default(0),
    queue: z.array(z.unknown()).default([]),
  })
  .passthrough()

export { PLAYER_STATE }
export type { Corner, PlayerState, QueuePagination, RepeatMode } from '@/stores/player-store.types'

export const usePlayerStore = create<PlayerStore>()(
  persist(
    (...args) => ({
      ...createPlayerSlice(...args),
      ...createPlayerQueueSlice(...args),
    }),
    {
      name: 'player-store',
      version: 1,
      migrate: (state: unknown) => {
        const parsed = PersistedPlayerSchema.safeParse(state)
        if (!parsed.success) return state
        const { currentPosition, queue } = parsed.data
        parsed.data.currentPosition = Math.max(
          0,
          Math.min(currentPosition, Math.max(0, queue.length - 1)),
        )
        return parsed.data
      },
      partialize: (state) => {
        if (state.currentVideo?.isEphemeral === true) {
          return {
            currentVideo: null,
            playerState: PLAYER_STATE.HIDDEN,
            miniCorner: state.miniCorner,
            queue: [],
            currentPosition: 0,
            queueSourceName: null,
            queueSourceSlug: null,
            queueSourceSort: null,
            queuePage: 0,
            queueHasMore: false,
            queueTotal: 0,
          }
        }
        const safePosition = Math.max(
          0,
          Math.min(state.currentPosition, Math.max(0, state.queue.length - 1)),
        )
        return {
          currentVideo: state.currentVideo,
          playerState:
            state.playerState === PLAYER_STATE.FULLSCREEN ? PLAYER_STATE.MINI : state.playerState,
          miniCorner: state.miniCorner,
          queue: state.queue,
          currentPosition: safePosition,
          queueSourceName: state.queueSourceName,
          queueSourceSlug: state.queueSourceSlug,
          queueSourceSort: state.queueSourceSort,
          queuePage: state.queuePage,
          queueHasMore: state.queueHasMore,
          queueTotal: state.queueTotal,
        }
      },
    },
  ),
)
