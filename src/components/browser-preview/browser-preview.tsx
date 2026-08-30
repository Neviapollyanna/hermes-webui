/**
 * BrowserPreview — server-side browser preview pane for Hermes Workspace.
 *
 * Gives vibe-coding a live surface inside the web UI:
 *  - mode "dev":  <iframe src="http://localhost:<port>">  → live frontend dev server
 *  - mode "src":  <iframe srcDoc={html}>                  → live HTML artifact from the agent
 *
 * Reuses the iframe sandbox pattern already used by:
 *  - hermes-world-embed.tsx (external URL iframe)
 *  - conductor.tsx (mission output preview iframe)
 *  - files-screen.tsx (HTML file preview iframe)
 *
 * This is a self-contained component — it does NOT touch core agent surfaces,
 * per AGENTS.md ("capability lives at the edges").
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'

/**
 * Auto-refresh channel (PR #6691 pattern, adapted to this SPA).
 * Any producer in the app (terminal, file editor, or the agent harness)
 * can post a message here after a filesystem mutation to make the live
 * preview re-render without a manual Refresh click:
 *   new BroadcastChannel('hermes-preview-sync').postMessage({ type: 'mutated' })
 * This component only listens — it never mutates core surfaces.
 */
const PREVIEW_SYNC_CHANNEL = 'hermes-preview-sync'

export type BrowserPreviewMode = 'dev' | 'src'

type BrowserPreviewProps = {
  /** When set, shows live HTML (agent artifact) instead of the dev server. */
  srcDoc?: string | null
  /** Dev server URL to embed (defaults to Vite default). */
  devUrl?: string
}

const DEFAULT_DEV_URL = 'http://localhost:5173'

export default function BrowserPreview({
  srcDoc = null,
  devUrl = DEFAULT_DEV_URL,
}: BrowserPreviewProps) {
  const [mode, setMode] = useState<BrowserPreviewMode>(srcDoc ? 'src' : 'dev')
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [autoRefresh, setAutoRefresh] = useState(false)
  // Bumping this remounts the iframe → forces a hard refresh of the preview.
  const [refreshKey, setRefreshKey] = useState(0)

  const handleRefresh = useCallback(() => {
    setLoaded(false)
    setFailed(false)
    setRefreshKey((k) => k + 1)
  }, [])

  // PR #6691 pattern: when auto-refresh is on, listen for filesystem-mutation
  // signals and hard-reload the iframe. No core surfaces touched.
  useEffect(() => {
    if (!autoRefresh) return
    let channel: BroadcastChannel | null = null
    try {
      channel = new BroadcastChannel(PREVIEW_SYNC_CHANNEL)
      channel.onmessage = (e: MessageEvent) => {
        if (e.data?.type === 'mutated') handleRefresh()
      }
    } catch {
      // BroadcastChannel unavailable (older browser) — auto-refresh is a no-op.
    }
    return () => channel?.close()
  }, [autoRefresh, handleRefresh])

  const effectiveSrc = useMemo(() => {
    if (mode === 'src' && srcDoc) return 'about:srcdoc'
    return devUrl
  }, [mode, srcDoc, devUrl])

  const switchMode = useCallback(
    (next: BrowserPreviewMode) => {
      if (next === 'src' && !srcDoc) return
      setMode(next)
      handleRefresh()
    },
    [srcDoc, handleRefresh],
  )

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden border-l border-primary-200 bg-neutral-950">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-primary-200 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-primary-500">
            Browser
          </span>
          <div className="flex gap-1">
            <Button
              variant={mode === 'dev' ? 'default' : 'outline'}
              className="h-7 px-2 text-xs"
              onClick={() => switchMode('dev')}
            >
              Dev
            </Button>
            <Button
              variant={mode === 'src' && srcDoc ? 'default' : 'outline'}
              className="h-7 px-2 text-xs"
              disabled={!srcDoc}
              onClick={() => switchMode('src')}
            >
              HTML
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            variant={autoRefresh ? 'default' : 'outline'}
            className="h-7 px-2 text-xs"
            onClick={() => setAutoRefresh((v) => !v)}
            title="Auto-refresh on agent file changes"
          >
            Auto
          </Button>
          <Button variant="outline" className="h-7 px-2 text-xs" onClick={handleRefresh}>
            ↻ Refresh
          </Button>
          {mode === 'dev' && (
            <a
              href={devUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md border border-primary-200 px-2 py-1 text-xs font-medium text-primary-500 transition hover:text-primary-700"
            >
              Open ↗
            </a>
          )}
        </div>
      </div>

      {/* Preview surface */}
      <div className="relative min-h-0 flex-1">
        {mode === 'src' && srcDoc ? (
          <iframe
            key={`src-${refreshKey}`}
            title="Browser preview (HTML artifact)"
            srcDoc={srcDoc}
            sandbox="allow-scripts allow-same-origin"
            className="h-full w-full border-0 bg-white"
          />
        ) : (
          <iframe
            key={`dev-${refreshKey}`}
            title="Browser preview (dev server)"
            src={effectiveSrc}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            sandbox="allow-scripts allow-same-origin"
            className="h-full w-full border-0 bg-white"
          />
        )}

        {/* Loading veil */}
        {!loaded && !failed && mode === 'dev' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-neutral-950">
            <div className="text-xs font-medium uppercase tracking-[0.2em] text-primary-400">
              Loading preview…
            </div>
          </div>
        )}

        {/* Fallback */}
        {failed && mode === 'dev' && (
          <div className="absolute inset-0 flex items-center justify-center bg-neutral-950 px-4">
            <div className="max-w-sm rounded-2xl border border-primary-200 bg-black/40 px-6 py-6 text-center">
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-primary-400">
                Preview unavailable
              </div>
              <p className="mt-3 text-sm leading-relaxed text-primary-500">
                No dev server at <code className="font-mono">{devUrl}</code>. Start
                your frontend (e.g. <code className="font-mono">pnpm dev</code>) so the
                agent's output renders here live.
              </p>
              <a
                href={devUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-block rounded-full bg-indigo-500 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-white transition hover:bg-indigo-400"
              >
                Open full ↗
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
