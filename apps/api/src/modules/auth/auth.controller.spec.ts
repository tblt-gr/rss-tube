import { ForbiddenException, UnauthorizedException } from '@nestjs/common'
import type { FastifyReply } from 'fastify'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthController } from '@modules/auth/auth.controller'
import type { AuthService } from '@modules/auth/auth.service'

describe('AuthController', () => {
  let authService: {
    isAuthEnabled: ReturnType<typeof vi.fn>
    refresh: ReturnType<typeof vi.fn>
    logout: ReturnType<typeof vi.fn>
    getRefreshMaxAgeSeconds: ReturnType<typeof vi.fn>
  }
  let controller: AuthController
  let reply: FastifyReply

  beforeEach(() => {
    authService = {
      isAuthEnabled: vi.fn().mockReturnValue(false),
      refresh: vi.fn(),
      logout: vi.fn(),
      getRefreshMaxAgeSeconds: vi.fn().mockReturnValue(60),
    }
    reply = { setCookie: vi.fn(), clearCookie: vi.fn() } as unknown as FastifyReply
    const configService = { get: vi.fn().mockReturnValue('/') }
    controller = new AuthController(authService as unknown as AuthService, configService as never)
  })

  describe('refresh', () => {
    it('throws ForbiddenException when auth is disabled and no cookie is sent', async () => {
      await expect(controller.refresh(undefined, reply)).rejects.toThrow(ForbiddenException)
      expect(authService.refresh).not.toHaveBeenCalled()
    })

    it('throws UnauthorizedException when auth is enabled and no cookie is sent', async () => {
      authService.isAuthEnabled.mockReturnValue(true)

      await expect(controller.refresh(undefined, reply)).rejects.toThrow(UnauthorizedException)
      expect(authService.refresh).not.toHaveBeenCalled()
    })

    it('rotates the refresh cookie when auth is enabled', async () => {
      authService.isAuthEnabled.mockReturnValue(true)
      authService.refresh.mockResolvedValue({ accessToken: 'access', refreshToken: 'rotated' })

      await expect(controller.refresh('mytoken', reply)).resolves.toEqual({ accessToken: 'access' })
      expect(authService.refresh).toHaveBeenCalledWith('mytoken')
      expect(reply.setCookie).toHaveBeenCalledWith(
        'refresh_token',
        'rotated',
        expect.objectContaining({ httpOnly: true, maxAge: 60, path: '/' }),
      )
    })
  })

  describe('logout', () => {
    it('clears the cookie without revoking when auth is disabled', async () => {
      await controller.logout('mytoken', reply)

      expect(authService.logout).not.toHaveBeenCalled()
      expect(reply.clearCookie).toHaveBeenCalledWith('refresh_token', { path: '/' })
    })

    it('revokes the token and clears the cookie when auth is enabled', async () => {
      authService.isAuthEnabled.mockReturnValue(true)

      await controller.logout('mytoken', reply)

      expect(authService.logout).toHaveBeenCalledWith('mytoken')
      expect(reply.clearCookie).toHaveBeenCalledWith('refresh_token', { path: '/' })
    })

    it('clears the cookie when auth is enabled and no cookie is sent', async () => {
      authService.isAuthEnabled.mockReturnValue(true)

      await controller.logout(undefined, reply)

      expect(authService.logout).not.toHaveBeenCalled()
      expect(reply.clearCookie).toHaveBeenCalledWith('refresh_token', { path: '/' })
    })
  })
})
