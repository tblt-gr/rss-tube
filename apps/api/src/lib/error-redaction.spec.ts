import { describe, expect, it } from 'vitest'
import { AxiosError } from 'axios'
import { describeHttpError, redactSecrets } from '@lib/error-redaction'

describe('redactSecrets', () => {
  it('drops the whole query string of an absolute URL, keeping origin and path', () => {
    expect(
      redactSecrets(
        'GET https://www.googleapis.com/youtube/v3/videos?id=abc&key=AIzaSyTOPSECRET failed',
      ),
    ).toBe('GET https://www.googleapis.com/youtube/v3/videos?[REDACTED] failed')
  })

  it('drops a query string carrying an unknown credential parameter name', () => {
    expect(redactSecrets('https://api.example.com/v1/resource?signature=deadbeef')).toBe(
      'https://api.example.com/v1/resource?[REDACTED]',
    )
  })

  it('leaves an absolute URL without a query string untouched', () => {
    expect(redactSecrets('https://www.youtube.com/channel/UC123')).toBe(
      'https://www.youtube.com/channel/UC123',
    )
  })

  it('redacts secret-bearing parameters of a relative path', () => {
    expect(redactSecrets('GET /youtube/v3/videos?id=abc&key=AIzaSyTOPSECRET failed')).toBe(
      'GET /youtube/v3/videos?id=abc&key=[REDACTED] failed',
    )
  })

  it('redacts known credential parameter names regardless of case', () => {
    expect(redactSecrets('/v1?Access_Token=xyz&API_KEY=abc&Signature=def')).toBe(
      '/v1?Access_Token=[REDACTED]&API_KEY=[REDACTED]&Signature=[REDACTED]',
    )
  })

  it('leaves text without a URL or a secret untouched', () => {
    expect(redactSecrets('No items returned from YouTube Data API')).toBe(
      'No items returned from YouTube Data API',
    )
  })
})

describe('describeHttpError', () => {
  it('describes an axios error by code, status and redacted message', () => {
    const error = new AxiosError(
      'Request failed with status code 403',
      'ERR_BAD_REQUEST',
      { url: 'https://www.googleapis.com/youtube/v3/videos?key=AIzaSyTOPSECRET' } as never,
      undefined,
      { status: 403 } as never,
    )

    const described = describeHttpError(error)

    expect(described).toBe(
      'AxiosError code=ERR_BAD_REQUEST status=403: Request failed with status code 403',
    )
    expect(described).not.toContain('AIzaSyTOPSECRET')
  })

  it('never keeps the request URL query string of an axios message', () => {
    const error = new AxiosError(
      'connect ETIMEDOUT https://www.googleapis.com/youtube/v3/videos?key=AIzaSyTOPSECRET',
      'ECONNABORTED',
    )

    const described = describeHttpError(error)

    expect(described).toBe(
      'AxiosError code=ECONNABORTED: connect ETIMEDOUT https://www.googleapis.com/youtube/v3/videos?[REDACTED]',
    )
    expect(described).not.toContain('AIzaSyTOPSECRET')
  })

  it('describes an axios error carrying neither code nor response', () => {
    expect(describeHttpError(new AxiosError('boom'))).toBe('AxiosError: boom')
  })

  it('describes an axios error without a message', () => {
    expect(describeHttpError(new AxiosError(undefined, 'ECONNRESET'))).toBe(
      'AxiosError code=ECONNRESET',
    )
  })

  it('describes a plain error by name and message, with secrets redacted', () => {
    const error = new Error('failed on https://example.com/v3?key=AIzaSyTOPSECRET')

    expect(describeHttpError(error)).toBe('Error: failed on https://example.com/v3?[REDACTED]')
  })

  it('describes a non-error value with secrets redacted', () => {
    expect(describeHttpError('boom /v3?key=AIzaSyTOPSECRET')).toBe('boom /v3?key=[REDACTED]')
  })
})
