import { describe, it, expect } from 'vitest'
import { generateQrMatrix } from './qrcode'

describe('generateQrMatrix', () => {
  it('genera una matriz cuadrada con patrones finder para una URL de checkout de Mercado Pago', () => {
    const url =
      'https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=123456789-abcdef12-3456-7890-abcd-ef1234567890'
    const matrix = generateQrMatrix(url)

    expect(matrix.length).toBeGreaterThanOrEqual(21)
    expect(matrix[0].length).toBe(matrix.length)

    // Esquina superior izquierda del patrón finder (7x7 borde oscuro)
    for (let i = 0; i < 7; i++) {
      expect(matrix[0][i]).toBe(true)
      expect(matrix[6][i]).toBe(true)
      expect(matrix[i][0]).toBe(true)
      expect(matrix[i][6]).toBe(true)
    }
    // Centro 3x3 del finder pattern también es oscuro
    expect(matrix[3][3]).toBe(true)
  })
})
