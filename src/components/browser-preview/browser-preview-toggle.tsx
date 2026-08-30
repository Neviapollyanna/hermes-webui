/**
 * BrowserPreviewToggle — floating button that shows/hides the BrowserPreview pane.
 *
 * Mirrors ChatPanelToggle's lazy/isolated pattern so the preview surface stays
 * out of the eager entry bundle and never mutates core agent state.
 */
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

type BrowserPreviewToggleProps = {
  active: boolean
  onToggle: () => void
}

export function BrowserPreviewToggle({ active, onToggle }: BrowserPreviewToggleProps) {
  // Keep the toggle mounted only on desktop non-chat surfaces (matches ChatPanelToggle).
  const [isDesktop, setIsDesktop] = useState(true)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const update = () => setIsDesktop(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  if (!isDesktop) return null

  return (
    <Button
      variant={active ? 'default' : 'outline'}
      onClick={onToggle}
      className="fixed bottom-20 right-4 z-40 h-10 w-10 rounded-full p-0 shadow-lg"
      aria-label="Toggle browser preview"
      title="Browser preview"
    >
      🌐
    </Button>
  )
}
