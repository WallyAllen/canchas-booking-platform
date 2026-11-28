import { describe, it, expect } from 'vitest'
import {
  encryptToken,
  decryptToken,
  createOAuthState,
  verifyOAuthState,
} from './oauth'

describe('Mercado Pago OAuth crypto & state', () => {
  it('cifra y descifra tokens OAuth con AES-256-GCM produciendo IV aleatorio', () => {
    const token = 'APP_USR-1234567890-091215-abcdef1234567890-987654321'
    const enc1 = encryptToken(token)
    const enc2 = encryptToken(token)

    expect(enc1).not.toBe(token)
    expect(enc1).not.toBe(enc2) // IV distinto por cifrado
    expect(decryptToken(enc1)).toBe(token)
    expect(decryptToken(enc2)).toBe(token)
  })

  it('rechaza un ciphertext adulterado (autenticación GCM)', () => {
    const enc = encryptToken('APP_USR-secreto')
    const parts = enc.split(':')
    parts[2] = parts[2].slice(0, -2) + 'AA'
    expect(() => decryptToken(parts.join(':'))).toThrow()
  })

  it('firma y verifica el state de OAuth vinculando venueId y userId', () => {
    const state = createOAuthState('venue-123', 'user-456')
    const verified = verifyOAuthState(state)

    expect(verified).toMatchObject({
      venueId: 'venue-123',
      userId: 'user-456',
    })
  })

  it('rechaza un state con firma inválida', () => {
    const state = createOAuthState('venue-123', 'user-456')
    expect(verifyOAuthState(state + 'x')).toBeNull()
  })
})
