import { describe, it, expect } from 'vitest'
import { ApiError } from '@/lib/api'
import { extractErrorCode } from '@/lib/extract-error-code'

describe('extractErrorCode', () => {
  it('returns the code property from an ApiError', () => {
    const error = new ApiError('message', 409, 'PLAYLIST_DUPLICATE_VIDEO')
    expect(extractErrorCode(error)).toBe('PLAYLIST_DUPLICATE_VIDEO')
  })

  it('returns null for a non-ApiError', () => {
    expect(extractErrorCode(new Error('something'))).toBeNull()
  })

  it('returns null when ApiError has no code', () => {
    const error = new ApiError('Some message', 500, null)
    expect(extractErrorCode(error)).toBeNull()
  })

  it('returns null when code is an empty string', () => {
    const error = new ApiError('', 400, '')
    expect(extractErrorCode(error)).toBeNull()
  })

  it('returns null when code is omitted', () => {
    const error = new ApiError('msg', 400)
    expect(extractErrorCode(error)).toBeNull()
  })
})
