import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'

const IV_LENGTH = 12

function deriveKey(key: string): Buffer {
  return createHash('sha256').update(key).digest()
}

export function encrypt(plaintext: string, key: string): string {
  const derivedKey = deriveKey(key)
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv('aes-256-gcm', derivedKey, iv)
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${ciphertext.toString('hex')}`
}

export function decrypt(payload: string, key: string): string {
  const [ivHex, authTagHex, cipherHex] = payload.split(':')
  if (!ivHex || !authTagHex || !cipherHex) {
    throw new Error('Invalid encrypted payload format')
  }
  const derivedKey = deriveKey(key)
  const decipher = createDecipheriv('aes-256-gcm', derivedKey, Buffer.from(ivHex, 'hex'))
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'))
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(cipherHex, 'hex')),
    decipher.final(),
  ])
  return plaintext.toString('utf8')
}
