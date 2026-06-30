import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EventsGateway } from '@websocket/events.gateway'

function createMockConfig(authEnabled: boolean) {
  return {
    get: vi.fn().mockReturnValue(authEnabled),
  }
}

function createMockJwt() {
  return {
    verify: vi.fn(),
  }
}

function createMockPrisma() {
  return {
    user: {
      findUnique: vi.fn(),
    },
  }
}

function createMockClient(token?: string) {
  return {
    id: 'client-1',
    handshake: {
      auth: { token },
      headers: {},
    },
    disconnect: vi.fn(),
  }
}

describe('EventsGateway', () => {
  let config: ReturnType<typeof createMockConfig>
  let jwt: ReturnType<typeof createMockJwt>
  let prisma: ReturnType<typeof createMockPrisma>
  let gateway: EventsGateway

  beforeEach(() => {
    config = createMockConfig(true)
    jwt = createMockJwt()
    prisma = createMockPrisma()
    gateway = new EventsGateway(config as never, jwt as never, prisma as never)
  })

  describe('handleConnection', () => {
    it('keeps the client connected with a valid token and matching tokenVersion', async () => {
      jwt.verify.mockReturnValue({ sub: 1, ver: 3 })
      prisma.user.findUnique.mockResolvedValue({ tokenVersion: 3 })
      const client = createMockClient('valid-token')

      await gateway.handleConnection(client as never)

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        select: { tokenVersion: true },
      })
      expect(client.disconnect).not.toHaveBeenCalled()
    })

    it('disconnects when the token version is stale', async () => {
      jwt.verify.mockReturnValue({ sub: 1, ver: 2 })
      prisma.user.findUnique.mockResolvedValue({ tokenVersion: 3 })
      const client = createMockClient('stale-token')

      await gateway.handleConnection(client as never)

      expect(client.disconnect).toHaveBeenCalledWith(true)
    })

    it('disconnects when the user is not found', async () => {
      jwt.verify.mockReturnValue({ sub: 99, ver: 1 })
      prisma.user.findUnique.mockResolvedValue(null)
      const client = createMockClient('valid-token')

      await gateway.handleConnection(client as never)

      expect(client.disconnect).toHaveBeenCalledWith(true)
    })

    it('disconnects when the user lookup throws', async () => {
      jwt.verify.mockReturnValue({ sub: 1, ver: 1 })
      prisma.user.findUnique.mockRejectedValue(new Error('db down'))
      const client = createMockClient('valid-token')

      await gateway.handleConnection(client as never)

      expect(client.disconnect).toHaveBeenCalledWith(true)
    })

    it('disconnects when the token is invalid', async () => {
      jwt.verify.mockImplementation(() => {
        throw new Error('invalid')
      })
      const client = createMockClient('bad-token')

      await gateway.handleConnection(client as never)

      expect(prisma.user.findUnique).not.toHaveBeenCalled()
      expect(client.disconnect).toHaveBeenCalledWith(true)
    })

    it('disconnects when no token is provided', async () => {
      const client = createMockClient(undefined)

      await gateway.handleConnection(client as never)

      expect(jwt.verify).not.toHaveBeenCalled()
      expect(client.disconnect).toHaveBeenCalledWith(true)
    })

    it('allows connection without auth when auth is disabled', async () => {
      config.get.mockReturnValue(false)
      const client = createMockClient(undefined)

      await gateway.handleConnection(client as never)

      expect(jwt.verify).not.toHaveBeenCalled()
      expect(client.disconnect).not.toHaveBeenCalled()
    })
  })
})
