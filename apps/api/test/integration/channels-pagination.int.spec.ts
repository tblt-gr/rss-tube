import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ChannelsService } from '@modules/channels/channels.service'
import { startTestDatabase, type TestDatabase } from './postgres-container'
import { createChannel, resetDatabase } from './videos-test-harness'

describe('ChannelsService pagination (integration)', () => {
  let db: TestDatabase
  let service: ChannelsService

  beforeAll(async () => {
    db = await startTestDatabase()
    service = new ChannelsService(
      db.prisma as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    )
  })

  afterAll(async () => {
    await db?.stop()
  })

  beforeEach(async () => {
    await resetDatabase(db.prisma)
  })

  it('sorts and paginates mixed-case accented names in PostgreSQL', async () => {
    for (const name of ['zebra', 'Élucide', 'eclair', 'Beta', 'alpha']) {
      await createChannel(db.prisma, { name })
    }

    const firstPage = await service.findAll({ page: 1, limit: 2 })
    const secondPage = await service.findAll({ page: 2, limit: 2 })
    const searchResult = await service.findAll({ page: 1, limit: 10, search: 'e' })

    expect(firstPage).toMatchObject({
      page: 1,
      total: 5,
      totalPages: 3,
      channels: [{ name: 'alpha' }, { name: 'Beta' }],
    })
    expect(secondPage).toMatchObject({
      page: 2,
      total: 5,
      totalPages: 3,
      channels: [{ name: 'eclair' }, { name: 'Élucide' }],
    })
    expect(searchResult).toMatchObject({
      total: 4,
      channels: [{ name: 'Beta' }, { name: 'eclair' }, { name: 'Élucide' }, { name: 'zebra' }],
    })
  })
})
