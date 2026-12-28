import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

import { validPassword } from '../validators/account.validator.js'

const options = { N: 32_768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }
const saltBytes = 16
const keyBytes = 32
const profile = ['scrypt', options.N, options.r, options.p].join('$')

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keyBytes, options, (error, key) => {
      if (error) {
        reject(error)

        return
      }

      resolve(key)
    })
  })
}

export async function hashPassword(password: string) {
  if (!validPassword(password)) {
    throw new RangeError('Invalid password')
  }

  const salt = randomBytes(saltBytes)
  const key = await deriveKey(password, salt)

  return [profile, salt.toString('hex'), key.toString('hex')].join('$')
}

export async function verifyPassword(password: string, record: string | undefined) {
  if (record === undefined) {
    await deriveKey(password, Buffer.alloc(saltBytes))

    return false
  }

  const prefix = profile + '$'

  if (!record.startsWith(prefix) || !validPassword(password)) {
    return false
  }

  const [salt, key, extra] = record.slice(prefix.length).split('$')

  if (
    !salt ||
    !key ||
    extra !== undefined ||
    salt.length !== saltBytes * 2 ||
    key.length !== keyBytes * 2 ||
    !/^[0-9a-f]+$/.test(salt + key)
  ) {
    return false
  }

  const actual = await deriveKey(password, Buffer.from(salt, 'hex'))

  return timingSafeEqual(actual, Buffer.from(key, 'hex'))
}
