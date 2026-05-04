import { useEffect, useRef } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/**
 * Trap Tab/Shift+Tab focus inside a container while it's mounted.
 *
 * Returns a ref to attach to the dialog *panel* (the inner element that owns the focusable
 * controls — not the backdrop). On mount the hook focuses the first focusable element so
 * keyboard users land inside the dialog rather than wherever the trigger was. On unmount it
 * restores focus to whatever was active before — the trigger button typically — so the
 * keyboard journey is symmetric.
 *
 * Why a hook and not a third-party library: the modal layer in this app is small enough that
 * pulling in `focus-trap-react` would be larger than this implementation, and the corner
 * cases (no focusable elements, removed elements at unmount) are easy to handle locally.
 */
export function useFocusTrap<T extends HTMLElement>(active: boolean = true) {
  const ref = useRef<T>(null)

  useEffect(() => {
    if (!active) return
    const node = ref.current
    if (!node) return

    const previouslyFocused = document.activeElement as HTMLElement | null

    const getFocusable = (): HTMLElement[] =>
      Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
        // `offsetParent === null` filters out hidden elements (display:none, hidden ancestors).
        // Keeps us from teleporting focus to a control inside a collapsed panel.
        .filter((el) => el.offsetParent !== null)

    // Defer the initial focus by one microtask so React's commit lands first — otherwise
    // we may try to focus something that hasn't mounted yet on the very first render.
    queueMicrotask(() => {
      const focusable = getFocusable()
      if (focusable.length > 0) focusable[0].focus()
    })

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const focusable = getFocusable()
      if (focusable.length === 0) {
        e.preventDefault()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const current = document.activeElement as HTMLElement | null

      if (e.shiftKey && current === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && current === last) {
        e.preventDefault()
        first.focus()
      }
    }

    node.addEventListener('keydown', onKeyDown)

    return () => {
      node.removeEventListener('keydown', onKeyDown)
      // The trigger may have been unmounted while the modal was open (rare — happens when
      // the modal navigates away or the underlying list re-rendered). Guard the focus call.
      try {
        previouslyFocused?.focus?.()
      } catch {
        // ignore — nothing useful to do here
      }
    }
  }, [active])

  return ref
}
