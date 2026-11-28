/**
 * Generador minimalista de matriz QR (ISO/IEC 18004) en modo Byte, nivel ECC L,
 * versiones 1 a 10 (hasta 271 bytes, suficiente para cualquier URL de checkout
 * de Mercado Pago). Corre 100% local sin enviar URLs a servidores externos.
 */

interface VersionInfo {
  size: number
  totalDataCodewords: number
  ecCodewordsPerBlock: number
  blocksGroup1: number
  dataCodewordsGroup1: number
  blocksGroup2: number
  dataCodewordsGroup2: number
  alignmentCenters: number[]
}

// Parámetros oficiales ISO/IEC 18004 para nivel de corrección L (versiones 1..10)
const VERSION_TABLE: Record<number, VersionInfo> = {
  1: { size: 21, totalDataCodewords: 19, ecCodewordsPerBlock: 7, blocksGroup1: 1, dataCodewordsGroup1: 19, blocksGroup2: 0, dataCodewordsGroup2: 0, alignmentCenters: [] },
  2: { size: 25, totalDataCodewords: 34, ecCodewordsPerBlock: 10, blocksGroup1: 1, dataCodewordsGroup1: 34, blocksGroup2: 0, dataCodewordsGroup2: 0, alignmentCenters: [6, 18] },
  3: { size: 29, totalDataCodewords: 55, ecCodewordsPerBlock: 15, blocksGroup1: 1, dataCodewordsGroup1: 55, blocksGroup2: 0, dataCodewordsGroup2: 0, alignmentCenters: [6, 22] },
  4: { size: 33, totalDataCodewords: 80, ecCodewordsPerBlock: 20, blocksGroup1: 1, dataCodewordsGroup1: 80, blocksGroup2: 0, dataCodewordsGroup2: 0, alignmentCenters: [6, 26] },
  5: { size: 37, totalDataCodewords: 108, ecCodewordsPerBlock: 26, blocksGroup1: 1, dataCodewordsGroup1: 108, blocksGroup2: 0, dataCodewordsGroup2: 0, alignmentCenters: [6, 30] },
  6: { size: 41, totalDataCodewords: 136, ecCodewordsPerBlock: 18, blocksGroup1: 2, dataCodewordsGroup1: 68, blocksGroup2: 0, dataCodewordsGroup2: 0, alignmentCenters: [6, 34] },
  7: { size: 45, totalDataCodewords: 156, ecCodewordsPerBlock: 20, blocksGroup1: 2, dataCodewordsGroup1: 78, blocksGroup2: 0, dataCodewordsGroup2: 0, alignmentCenters: [6, 22, 38] },
  8: { size: 49, totalDataCodewords: 194, ecCodewordsPerBlock: 24, blocksGroup1: 2, dataCodewordsGroup1: 97, blocksGroup2: 0, dataCodewordsGroup2: 0, alignmentCenters: [6, 24, 42] },
  9: { size: 53, totalDataCodewords: 232, ecCodewordsPerBlock: 30, blocksGroup1: 2, dataCodewordsGroup1: 116, blocksGroup2: 0, dataCodewordsGroup2: 0, alignmentCenters: [6, 26, 46] },
  10: { size: 57, totalDataCodewords: 274, ecCodewordsPerBlock: 18, blocksGroup1: 2, dataCodewordsGroup1: 68, blocksGroup2: 2, dataCodewordsGroup2: 69, alignmentCenters: [6, 28, 50] },
}

const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
;(() => {
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255]
  }
})()

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function reedSolomonGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1])
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1)
    const root = GF_EXP[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], root)
    }
    poly = next
  }
  return poly
}

function reedSolomonRemainder(data: Uint8Array, degree: number): Uint8Array {
  const gen = reedSolomonGenerator(degree)
  const result = new Uint8Array(degree)
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ result[0]
    result.copyWithin(0, 1)
    result[degree - 1] = 0
    for (let j = 0; j < degree; j++) {
      result[j] ^= gfMul(gen[j + 1], factor)
    }
  }
  return result
}

function pickVersion(byteLength: number): number {
  for (let v = 1; v <= 10; v++) {
    const headerBits = v <= 9 ? 4 + 8 : 4 + 16
    const capacityBytes = Math.floor((VERSION_TABLE[v].totalDataCodewords * 8 - headerBits) / 8)
    if (byteLength <= capacityBytes) return v
  }
  throw new Error('Texto demasiado largo para generar QR (máx 271 bytes)')
}

function encodeDataCodewords(bytes: Uint8Array, version: number): Uint8Array {
  const info = VERSION_TABLE[version]
  const bits: number[] = []
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1)
    }
  }

  // Modo Byte = 0100
  pushBits(0b0100, 4)
  pushBits(bytes.length, version <= 9 ? 8 : 16)
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i], 8)
  }

  const maxBits = info.totalDataCodewords * 8
  const terminator = Math.min(4, maxBits - bits.length)
  pushBits(0, terminator)

  while (bits.length % 8 !== 0) {
    bits.push(0)
  }

  const codewords = new Uint8Array(info.totalDataCodewords)
  const byteLen = bits.length / 8
  for (let i = 0; i < byteLen; i++) {
    let b = 0
    for (let j = 0; j < 8; j++) {
      b = (b << 1) | bits[i * 8 + j]
    }
    codewords[i] = b
  }

  const pads = [0xec, 0x11]
  for (let i = byteLen; i < info.totalDataCodewords; i++) {
    codewords[i] = pads[(i - byteLen) % 2]
  }

  return codewords
}

function interleaveCodewords(dataCodewords: Uint8Array, version: number): Uint8Array {
  const info = VERSION_TABLE[version]
  const dataBlocks: Uint8Array[] = []
  const ecBlocks: Uint8Array[] = []
  let offset = 0

  for (let i = 0; i < info.blocksGroup1; i++) {
    const block = dataCodewords.slice(offset, offset + info.dataCodewordsGroup1)
    offset += info.dataCodewordsGroup1
    dataBlocks.push(block)
    ecBlocks.push(reedSolomonRemainder(block, info.ecCodewordsPerBlock))
  }
  for (let i = 0; i < info.blocksGroup2; i++) {
    const block = dataCodewords.slice(offset, offset + info.dataCodewordsGroup2)
    offset += info.dataCodewordsGroup2
    dataBlocks.push(block)
    ecBlocks.push(reedSolomonRemainder(block, info.ecCodewordsPerBlock))
  }

  const out: number[] = []
  const maxDataLen = Math.max(info.dataCodewordsGroup1, info.dataCodewordsGroup2)
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) out.push(block[i])
    }
  }
  for (let i = 0; i < info.ecCodewordsPerBlock; i++) {
    for (const block of ecBlocks) {
      out.push(block[i])
    }
  }

  return new Uint8Array(out)
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text)
  const version = pickVersion(bytes.length)
  const info = VERSION_TABLE[version]
  const size = info.size

  const modules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false))
  const isFunction: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false))

  const setFunctionModule = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = dark
      isFunction[r][c] = true
    }
  }

  // Finder patterns + separators
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr
        const c = left + dc
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6
        const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4
        setFunctionModule(r, c, inOuter && (onBorder || inInner))
      }
    }
  }

  drawFinder(0, 0)
  drawFinder(0, size - 7)
  drawFinder(size - 7, 0)

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunctionModule(6, i, i % 2 === 0)
    setFunctionModule(i, 6, i % 2 === 0)
  }

  // Alignment patterns
  const centers = info.alignmentCenters
  for (const r of centers) {
    for (const c of centers) {
      if (
        (r === 6 && c === 6) ||
        (r === 6 && c === size - 7) ||
        (r === size - 7 && c === 6)
      ) {
        continue
      }
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1
          setFunctionModule(r + dr, c + dc, dark)
        }
      }
    }
  }

  // Dark module + format reservation
  setFunctionModule(size - 8, 8, true)
  for (let i = 0; i < 9; i++) {
    if (!isFunction[8][i]) setFunctionModule(8, i, false)
    if (!isFunction[i][8]) setFunctionModule(i, 8, false)
  }
  for (let i = 0; i < 8; i++) {
    if (!isFunction[8][size - 1 - i]) setFunctionModule(8, size - 1 - i, false)
    if (!isFunction[size - 1 - i][8]) setFunctionModule(size - 1 - i, 8, false)
  }

  // Version >= 7 tiene bloques 6x3 de versión, pero un init_point de MP (~105 chars)
  // usa versión 5 o 6 (size 37 o 41). Si llegara a versión >= 7, reservamos bloques:
  if (version >= 7) {
    let rem = version
    for (let i = 0; i < 12; i++) {
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
    }
    const vBits = (version << 12) | rem
    for (let i = 0; i < 18; i++) {
      const bit = ((vBits >>> i) & 1) !== 0
      const a = size - 11 + (i % 3)
      const b = Math.floor(i / 3)
      setFunctionModule(a, b, bit)
      setFunctionModule(b, a, bit)
    }
  }

  // Colocar bits de datos en zigzag
  const allCodewords = interleaveCodewords(encodeDataCodewords(bytes, version), version)
  let bitIdx = 0
  const totalBits = allCodewords.length * 8

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < size; vert++) {
      const upward = ((right + 1) & 2) === 0
      const r = upward ? size - 1 - vert : vert
      for (let j = 0; j < 2; j++) {
        const c = right - j
        if (!isFunction[r][c]) {
          let dark = false
          if (bitIdx < totalBits) {
            dark = ((allCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0
            bitIdx++
          }
          // Máscara 0: (r + c) % 2 === 0
          if ((r + c) % 2 === 0) dark = !dark
          modules[r][c] = dark
        }
      }
    }
  }

  // Escribir bits de formato para ECC L (01) + Máscara 0 (000) -> 0x77c4
  const formatBits = 0x77c4
  const getFormatBit = (i: number) => ((formatBits >>> i) & 1) !== 0

  for (let i = 0; i <= 5; i++) setFunctionModule(8, i, getFormatBit(i))
  setFunctionModule(8, 7, getFormatBit(6))
  setFunctionModule(8, 8, getFormatBit(7))
  setFunctionModule(7, 8, getFormatBit(8))
  for (let i = 9; i < 15; i++) setFunctionModule(14 - i, 8, getFormatBit(i))

  for (let i = 0; i < 8; i++) setFunctionModule(size - 1 - i, 8, getFormatBit(i))
  for (let i = 8; i < 15; i++) setFunctionModule(8, size - 15 + i, getFormatBit(i))

  return modules
}
