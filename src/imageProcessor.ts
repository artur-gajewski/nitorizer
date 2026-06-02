/**
 * Applies a red/black duotone + vertical scan-line halftone effect
 * similar to the reference image.
 *
 * Steps:
 * 1. Convert to grayscale
 * 2. Map dark pixels → black, bright pixels → red (duotone)
 * 3. Optionally boost contrast before mapping
 * 4. Draw thin vertical black lines over the result (scan-line halftone)
 */

export interface ProcessOptions {
  /** 0–255. Pixels darker than this become black, brighter become the highlight colour. */
  threshold: number
  /** Red channel of the highlight colour (0–255) */
  highlightR: number
  /** Green channel of the highlight colour (0–255) */
  highlightG: number
  /** Blue channel of the highlight colour (0–255) */
  highlightB: number
  /** Total width of one period (coloured strip + black line) in px */
  lineSpacing: number
  /** Width of the black scan line within each period in px */
  lineWidth: number
  /** Contrast boost factor applied before thresholding (1 = none, >1 = more) */
  contrast: number
}

export const defaultOptions: ProcessOptions = {
  threshold: 110,
  highlightR: 232,
  highlightG: 38,
  highlightB: 18,
  lineSpacing: 5,
  lineWidth: 2,
  contrast: 1.4,
}

export function processImage(
  source: HTMLImageElement | HTMLCanvasElement,
  options: ProcessOptions = defaultOptions,
): HTMLCanvasElement {
  const { threshold, highlightR, highlightG, highlightB, lineSpacing, lineWidth, contrast } = options

  // ── 1. Draw source onto an offscreen canvas ──────────────────────────────
  const canvas = document.createElement('canvas')
  const maxDim = 1200
  let w = source instanceof HTMLImageElement ? source.naturalWidth : source.width
  let h = source instanceof HTMLImageElement ? source.naturalHeight : source.height
  if (w > maxDim || h > maxDim) {
    const ratio = Math.min(maxDim / w, maxDim / h)
    w = Math.round(w * ratio)
    h = Math.round(h * ratio)
  }
  canvas.width = w
  canvas.height = h

  const ctx = canvas.getContext('2d')!
  ctx.drawImage(source, 0, 0, w, h)

  // ── 2. Pixel-level duotone ───────────────────────────────────────────────
  const imageData = ctx.getImageData(0, 0, w, h)
  const data = imageData.data

  for (let i = 0; i < data.length; i += 4) {
    // Grayscale (luminance-weighted)
    let gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]

    // Contrast boost around midpoint (128)
    gray = Math.min(255, Math.max(0, (gray - 128) * contrast + 128))

    if (gray < threshold) {
      // Dark areas → black
      data[i] = 0
      data[i + 1] = 0
      data[i + 2] = 0
    } else {
      // Bright areas → highlight colour (red by default)
      data[i] = highlightR
      data[i + 1] = highlightG
      data[i + 2] = highlightB
    }
    data[i + 3] = 255
  }

  ctx.putImageData(imageData, 0, 0)

  // ── 3. Vertical scan-line overlay ────────────────────────────────────────
  ctx.fillStyle = 'rgba(0,0,0,1)'
  for (let x = 0; x < w; x += lineSpacing) {
    ctx.fillRect(x, 0, lineWidth, h)
  }

  return canvas
}

