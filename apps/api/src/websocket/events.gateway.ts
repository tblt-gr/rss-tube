import { Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets'
import { Server, Socket } from 'socket.io'

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  },
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(EventsGateway.name)
  private readonly expiryTimers = new Map<string, NodeJS.Timeout>()

  @WebSocketServer()
  server!: Server

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  handleConnection(client: Socket) {
    const authEnabled = this.configService.get<unknown>('AUTH_ENABLED')
    if (!authEnabled) {
      this.logger.debug(`Client connected (auth disabled): ${client.id}`)
      return
    }

    const auth = client.handshake.auth?.token as string | undefined
    const header = client.handshake.headers?.authorization?.replace('Bearer ', '')
    const token = auth ?? header

    if (!token) {
      client.disconnect(true)
      return
    }

    try {
      const payload = this.jwtService.verify<{ exp?: number }>(token)
      this.scheduleExpiryDisconnect(client, payload.exp)
      this.logger.debug(`Client connected: ${client.id}`)
    } catch {
      client.disconnect(true)
    }
  }

  handleDisconnect(client: Socket) {
    const timer = this.expiryTimers.get(client.id)
    if (timer) {
      clearTimeout(timer)
      this.expiryTimers.delete(client.id)
    }
    this.logger.debug(`Client disconnected: ${client.id}`)
  }

  private scheduleExpiryDisconnect(client: Socket, exp?: number) {
    if (!exp) return
    const delay = exp * 1000 - Date.now()
    if (delay <= 0) {
      client.disconnect(true)
      return
    }
    if (delay > 2147483647) return
    this.expiryTimers.set(
      client.id,
      setTimeout(() => {
        this.expiryTimers.delete(client.id)
        client.disconnect(true)
      }, delay),
    )
  }

  emitRefreshProgress(current: number, total: number) {
    this.server.emit('refresh:progress', { current, total })
  }

  emitRefreshComplete(newVideos: number) {
    this.server.emit('refresh:complete', { newVideos })
  }
}
