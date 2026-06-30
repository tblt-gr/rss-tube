import { describe, it, expect, vi, beforeEach } from 'vitest'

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

vi.mock('../../common/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}))

vi.mock('../../common/pipes/zod-validation.pipe', () => ({
  ZodValidationPipe: class ZodValidationPipe {
    transform(value: unknown) {
      return value
    }
  },
}))

vi.mock('@shared/schemas/settings.schema', () => ({
  UpdateSettingsSchema: {},
}))

import { SettingsController } from '@modules/settings/settings.controller'
import { SettingsService } from '@modules/settings/settings.service'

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
  feedColumns: 4,
  defaultPlaybackSpeed: 1.0,
  hideNoDescriptionGlobal: false,
  autoDeleteEnabled: false,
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
    const dto = { feedColumns: 5 }
    const updated = { ...MOCK_SETTINGS, feedColumns: 5 }
    settingsService.update.mockResolvedValue(updated)

    const result = await controller.update(dto)

    expect(settingsService.update).toHaveBeenCalledWith(dto)
    expect(result.feedColumns).toBe(5)
  })
})
