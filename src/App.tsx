import { useRef, useState, useCallback, useEffect } from 'react'
import { processImage, defaultOptions, ProcessOptions } from './imageProcessor'
import './App.css'

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')
}

function hexToRgb(hex: string): [number, number, number] {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!result) return [232, 38, 18]
  return [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
}

export default function App() {
  const [options, setOptions] = useState<ProcessOptions>(defaultOptions)
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null)
  const [outputCanvas, setOutputCanvas] = useState<HTMLCanvasElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)

  const loadFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      setSourceImage(img)
      URL.revokeObjectURL(url)
    }
    img.src = url
  }, [])

  // Re-process whenever source image or options change
  useEffect(() => {
    if (!sourceImage) return
    setIsProcessing(true)
    // Use a small timeout so the UI can update before the heavy computation
    const id = setTimeout(() => {
      const result = processImage(sourceImage, options)
      setOutputCanvas(result)
      setIsProcessing(false)
    }, 20)
    return () => clearTimeout(id)
  }, [sourceImage, options])

  // Render output canvas into the preview div
  useEffect(() => {
    if (!previewRef.current || !outputCanvas) return
    previewRef.current.innerHTML = ''
    outputCanvas.style.maxWidth = '100%'
    outputCanvas.style.height = 'auto'
    outputCanvas.style.display = 'block'
    previewRef.current.appendChild(outputCanvas)
  }, [outputCanvas])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const file = e.dataTransfer.files[0]
      if (file) loadFile(file)
    },
    [loadFile],
  )

  const handleDownload = () => {
    if (!outputCanvas) return
    const link = document.createElement('a')
    link.download = 'nitorizer-output.png'
    link.href = outputCanvas.toDataURL('image/png')
    link.click()
  }

  const highlightHex = rgbToHex(options.highlightR, options.highlightG, options.highlightB)

  return (
    <div className="app">
      <header className="app-header">
        <h1>
          <span className="logo-n">N</span>itorize
        </h1>
        <p className="subtitle">Duotone · Vertical Halftone · Poster Effect</p>
      </header>

      <main className="main">
        {/* ── Upload Zone ─────────────────────────────────────────────── */}
        {!sourceImage && (
          <div
            className={`drop-zone ${isDragging ? 'dragging' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <p>Drop an image here or <strong>click to browse</strong></p>
            <p className="hint">JPG, PNG, WEBP, GIF…</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={e => e.target.files?.[0] && loadFile(e.target.files[0])}
            />
          </div>
        )}

        {/* ── Preview + Controls ──────────────────────────────────────── */}
        {sourceImage && (
          <div className="workspace">
            {/* Controls */}
            <aside className="controls">
              <h2>Settings</h2>

              <label>
                <span>Highlight colour</span>
                <input
                  type="color"
                  value={highlightHex}
                  onChange={e => {
                    const [r, g, b] = hexToRgb(e.target.value)
                    setOptions(o => ({ ...o, highlightR: r, highlightG: g, highlightB: b }))
                  }}
                />
              </label>

              <label>
                <span>Threshold <em>{options.threshold}</em></span>
                <input
                  type="range" min="0" max="255" value={options.threshold}
                  onChange={e => setOptions(o => ({ ...o, threshold: Number(e.target.value) }))}
                />
              </label>

              <label>
                <span>Contrast <em>{options.contrast.toFixed(1)}×</em></span>
                <input
                  type="range" min="0.5" max="3" step="0.1" value={options.contrast}
                  onChange={e => setOptions(o => ({ ...o, contrast: Number(e.target.value) }))}
                />
              </label>

              <label>
                <span>Line spacing <em>{options.lineSpacing}px</em></span>
                <input
                  type="range" min="2" max="20" value={options.lineSpacing}
                  onChange={e => setOptions(o => ({ ...o, lineSpacing: Number(e.target.value) }))}
                />
              </label>

              <label>
                <span>Line width <em>{options.lineWidth}px</em></span>
                <input
                  type="range" min="1" max={options.lineSpacing - 1} value={options.lineWidth}
                  onChange={e => setOptions(o => ({ ...o, lineWidth: Number(e.target.value) }))}
                />
              </label>

              <div className="control-buttons">
                <button
                  className="btn-secondary"
                  onClick={() => { setSourceImage(null); setOutputCanvas(null) }}
                >
                  ← New image
                </button>
                <button
                  className="btn-primary"
                  onClick={handleDownload}
                  disabled={!outputCanvas || isProcessing}
                >
                  ↓ Download PNG
                </button>
              </div>
            </aside>

            {/* Canvas preview */}
            <div className="preview-wrapper">
              {isProcessing && <div className="processing-overlay">Processing…</div>}
              <div ref={previewRef} className="canvas-container" />
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

