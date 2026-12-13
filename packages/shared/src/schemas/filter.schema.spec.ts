import { describe, expect, it } from 'vitest'
import {
  ChannelFilterSchema,
  CreateChannelFilterSchema,
  UpdateChannelFilterSchema,
} from './channel-filter.schema'
import {
  CreateGlobalFilterSchema,
  GlobalFilterSchema,
  UpdateGlobalFilterSchema,
} from './global-filter.schema'

const stored = {
  id: 1,
  field: 'TITLE',
  expressions: ['ads'],
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
}

describe('filter schemas', () => {
  it('requires isEnabled in filter responses', () => {
    const channelFilter = { ...stored, channelId: 2, mode: 'BLACKLIST' }

    expect(ChannelFilterSchema.safeParse(channelFilter).success).toBe(false)
    expect(GlobalFilterSchema.safeParse(stored).success).toBe(false)
    expect(ChannelFilterSchema.parse({ ...channelFilter, isEnabled: false }).isEnabled).toBe(false)
    expect(GlobalFilterSchema.parse({ ...stored, isEnabled: false }).isEnabled).toBe(false)
  })

  it('accepts an update that only toggles the enabled state', () => {
    expect(UpdateChannelFilterSchema.parse({ isEnabled: false })).toEqual({ isEnabled: false })
    expect(UpdateGlobalFilterSchema.parse({ isEnabled: true })).toEqual({ isEnabled: true })
  })

  it('does not accept the enabled state on creation', () => {
    const dto = { field: 'TITLE', expressions: ['ads'], isEnabled: false }

    expect(CreateChannelFilterSchema.parse({ ...dto, mode: 'BLACKLIST' })).not.toHaveProperty(
      'isEnabled',
    )
    expect(CreateGlobalFilterSchema.parse(dto)).not.toHaveProperty('isEnabled')
  })
})
