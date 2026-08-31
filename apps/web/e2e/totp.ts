import { setTimeout as sleep } from 'node:timers/promises'
import * as OTPAuth from 'otpauth'

const PERIOD = 30
const DIGITS = 6
const POLL_MS = 250

export type TotpCode = {
  code: string
  step: number
}

function currentStep(): number {
  return Math.floor(Date.now() / 1000 / PERIOD)
}

export const NO_STEP_USED = -1

export async function totpCodeAfter(secret: string, usedStep: number): Promise<TotpCode> {
  while (currentStep() <= usedStep) {
    await sleep(POLL_MS)
  }

  const totp = new OTPAuth.TOTP({
    algorithm: 'SHA1',
    digits: DIGITS,
    period: PERIOD,
    secret: OTPAuth.Secret.fromBase32(secret),
  })

  const step = currentStep()

  return { step, code: totp.generate({ timestamp: step * PERIOD * 1000 }) }
}
