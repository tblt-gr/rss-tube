import * as OTPAuth from 'otpauth'

const TOTP_ISSUER = 'rss-tube'
const TOTP_PERIOD = 30
const TOTP_DIGITS = 6
const TOTP_WINDOW = 1
const TOTP_SECRET_BYTES = 20

export const TOTP_STEP_SIZE = TOTP_PERIOD

function buildTotp(label: string, secret: OTPAuth.Secret): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: TOTP_ISSUER,
    label,
    algorithm: 'SHA1',
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD,
    secret,
  })
}

export function generateTotpSecret(): string {
  return new OTPAuth.Secret({ size: TOTP_SECRET_BYTES }).base32
}

export function buildOtpauthUri(label: string, secret: string): string {
  return buildTotp(label, OTPAuth.Secret.fromBase32(secret)).toString()
}

export function verifyTotp(token: string, secret: string): number | null {
  const totp = buildTotp(TOTP_ISSUER, OTPAuth.Secret.fromBase32(secret))
  return totp.validate({ token, window: TOTP_WINDOW })
}
