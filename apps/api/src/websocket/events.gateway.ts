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
import type { JwtPayload } from '@modules/auth/auth.service'
import { JWT_ALGORITHMS } from '@modules/auth/jwt-algorithms'
import { PrismaService } from '@database/prisma.service'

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
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(client: Socket) {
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

    let payload: JwtPayload & { exp?: number }
    try {
      payload = this.jwtService.verify<JwtPayload & { exp?: number }>(token, {
        algorithms: JWT_ALGORITHMS,
      })
    } catch {
      client.disconnect(true)
      return
    }

    try {
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { tokenVersion: true },
      })

      if (!user || user.tokenVersion !== payload.ver) {
        client.disconnect(true)
        return
      }
    } catch {
      client.disconnect(true)
      return
    }

    this.scheduleExpiryDisconnect(client, payload.exp)
    this.logger.debug(`Client connected: ${client.id}`)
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

  emitChannelsMetadataProgress(current: number, total: number, name: string) {
    this.server.emit('channels:metadata-progress', { current, total, name })
  }

  emitChannelsMetadataComplete(updated: number, failed: number, cancelled = false) {
    this.server.emit('channels:metadata-complete', { updated, failed, cancelled })
  }

  emitVideosMetadataProgress(current: number, total: number, title: string) {
    this.server.emit('videos:metadata-progress', { current, total, title })
  }

  emitVideosMetadataComplete(updated: number, failed: number, cancelled = false) {
    this.server.emit('videos:metadata-complete', { updated, failed, cancelled })
  }
}
