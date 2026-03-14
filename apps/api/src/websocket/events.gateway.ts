import { Logger } from '@nestjs/common'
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

  handleConnection(client: Socket) {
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
