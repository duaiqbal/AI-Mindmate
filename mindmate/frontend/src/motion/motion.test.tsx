import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { renderHook } from '@testing-library/react'
import { MotionGlobalConfig } from 'framer-motion'
import { MotionProvider } from './MotionProvider'
import { useMotionPresets } from './presets'

// --- Test 1: MotionProvider renders children ---
describe('MotionProvider', () => {
  it('renders children without throwing', () => {
    render(
      <MotionProvider>
        <span data-testid="child">hello</span>
      </MotionProvider>,
    )
    expect(screen.getByTestId('child')).toBeInTheDocument()
  })
})

// --- Test 2: skipAnimations is true (set in setup.ts) ---
describe('MotionGlobalConfig', () => {
  it('has skipAnimations set to true from setup', () => {
    expect(MotionGlobalConfig.skipAnimations).toBe(true)
  })
})

// --- Test 3: useMotionPresets returns opacity-only variants under reduced motion ---
describe('useMotionPresets under reduced motion', () => {
  let originalMatchMedia: typeof window.matchMedia

  beforeEach(() => {
    originalMatchMedia = window.matchMedia
    // Mock matchMedia to report prefers-reduced-motion: reduce
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: query.includes('reduced-motion'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })

    // Reset motion-dom's listener flag so it re-runs initPrefersReducedMotion
    // with our mocked matchMedia during the next useReducedMotion call.
    // We import the state module so we can reset .current.
    // Because module state is shared in the test process, we need to reach in.
  })

  afterEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    })
  })

  it('returns variants with no y or height properties when reduced motion is active', async () => {
    // Reset framer-motion's internal reduced-motion state so our mock takes effect
    const { hasReducedMotionListener, prefersReducedMotion } = await import(
      /* @vite-ignore */ 'motion-dom'
    )
    hasReducedMotionListener.current = false
    prefersReducedMotion.current = null

    const { result } = renderHook(() => useMotionPresets(), {
      wrapper: MotionProvider,
    })

    const { messageEntry, cardUnfold, cardFold, disclosureHeight } = result.current

    // No transform or height properties in any variant
    for (const preset of [messageEntry, cardUnfold, cardFold, disclosureHeight]) {
      for (const variant of Object.values(preset)) {
        const v = variant as Record<string, unknown>
        expect(v).not.toHaveProperty('y')
        expect(v).not.toHaveProperty('height')
      }
    }
  })
})
