import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock NestJS decorators (not available in test environment)
vi.mock('@nestjs/common', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@nestjs/common')>()
  return {
    ...actual,
    Controller: () => () => undefined,
    Get: () => () => undefined,
    Patch: () => () => undefined,
    Body: () => () => undefined,
    UseGuards: () => () => undefined,
  }
})

vi.mock('../../common/guards/auth.guard.js', () => ({
  AuthGuard: class AuthGuard {},
}))

vi.mock('../../common/pipes/zod-validation.pipe.js', () => ({
  ZodValidationPipe: class ZodValidationPipe {
    transform(value: unknown) {
      return value
    }
  },
}))

vi.mock('@shared/schemas/settings.schema.js', () => ({
  UpdateSettingsSchema: {},
}))

import { SettingsController } from './settings.controller.js'
import { SettingsService } from './settings.service.js'

function createMockSettingsService() {
  return {
    findOne: vi.fn(),
    update: vi.fn(),
  }
}

const MOCK_SETTINGS = {
  refreshIntervalMinutes: 15,
  feedPeriodDays: 30,
  hideWatchedGlobal: false,
  hideShortsGlobal: false,
  hideLiveGlobal: false,
  videosPerPage: 30,
  defaultPlaybackSpeed: 1.0,
}

describe('SettingsController', () => {
  let controller: SettingsController
  let settingsService: ReturnType<typeof createMockSettingsService>

  beforeEach(() => {
    settingsService = createMockSettingsService()
    controller = new SettingsController(settingsService as unknown as SettingsService)
  })

  it('findOne should delegate to settingsService.findOne', async () => {
    settingsService.findOne.mockResolvedValue(MOCK_SETTINGS)

    const result = await controller.findOne()

    expect(settingsService.findOne).toHaveBeenCalledOnce()
    expect(result).toEqual(MOCK_SETTINGS)
  })

  it('update should delegate to settingsService.update with the body', async () => {
    const dto = { videosPerPage: 50 }
    const updated = { ...MOCK_SETTINGS, videosPerPage: 50 }
    settingsService.update.mockResolvedValue(updated)

    const result = await controller.update(dto)

    expect(settingsService.update).toHaveBeenCalledWith(dto)
    expect(result.videosPerPage).toBe(50)
  })
})
