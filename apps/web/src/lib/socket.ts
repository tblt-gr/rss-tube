import { io } from 'socket.io-client'
import { useAuthStore } from '@/stores/auth-store'

export const socket = io(import.meta.env.VITE_WS_URL ?? '/', {
  transports: ['websocket'],
  autoConnect: false,
  auth: (cb) => {
    cb({ token: useAuthStore.getState().accessToken })
  },
})
