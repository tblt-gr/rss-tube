import { Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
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

  @WebSocketServer()
  server!: Server

  constructor(private readonly configService: ConfigService) {}

  handleConnection(client: Socket) {
    const auth = client.handshake.auth?.token as string | undefined
    const header = client.handshake.headers?.authorization?.replace('Bearer ', '')
    const token = auth ?? header
    const apiToken = this.configService.get<string>('API_TOKEN')
    if (!token || token !== apiToken) {
      client.disconnect(true)
      return
    }
    this.logger.debug(`Client connected: ${client.id}`)
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Client disconnected: ${client.id}`)
  }

  emitRefreshProgress(current: number, total: number) {
    this.server.emit('refresh:progress', { current, total })
  }

  emitRefreshComplete(newVideos: number) {
    this.server.emit('refresh:complete', { newVideos })
  }

  emitNewVideosAvailable(count: number) {
    this.server.emit('new_videos_available', { count })
  }
}
