import { useReducedMotion } from 'framer-motion'

export const EASE_CALM: [number, number, number, number] = [0.22, 0.61, 0.36, 1]
export const EASE_STANDARD: [number, number, number, number] = [0.4, 0, 0.2, 1]
export const DUR_ENTER = 0.32
export const DUR_UNFOLD = 0.42
export const DUR_DISCLOSURE = 0.24

export function useMotionPresets() {
  const reduced = useReducedMotion()

  const messageEntry = reduced
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: DUR_ENTER } },
      }
    : {
        hidden: { opacity: 0, y: 6 },
        visible: { opacity: 1, y: 0, transition: { duration: DUR_ENTER, ease: EASE_CALM } },
      }

  const cardUnfold = reduced
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: DUR_UNFOLD } },
      }
    : {
        hidden: { opacity: 0, height: 0 },
        visible: { opacity: 1, height: 'auto', transition: { duration: DUR_UNFOLD, ease: EASE_CALM } },
      }

  const cardFold = reduced
    ? {
        visible: { opacity: 1 },
        hidden: { opacity: 0, transition: { duration: DUR_UNFOLD } },
      }
    : {
        visible: { opacity: 1, height: 'auto' },
        hidden: { opacity: 0, height: 0, transition: { duration: DUR_UNFOLD, ease: EASE_CALM } },
      }

  const disclosureHeight = reduced
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: DUR_DISCLOSURE } },
      }
    : {
        hidden: { height: 0, opacity: 0 },
        visible: { height: 'auto', opacity: 1, transition: { duration: DUR_DISCLOSURE, ease: EASE_CALM } },
      }

  return { messageEntry, cardUnfold, cardFold, disclosureHeight }
}
