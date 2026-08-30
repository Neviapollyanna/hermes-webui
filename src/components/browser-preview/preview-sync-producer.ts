// preview-sync-producer.ts
// Producer side of the BrowserPreview auto-refresh sync channel.
//
// The preview pane (browser-preview.tsx) listens on BroadcastChannel
// 'hermes-preview-sync' for { type: 'mutated' } and hard-reloads the
// iframe. BroadcastChannel is a browser-only API, so this producer must
// run in the browser. It is wired into the two UI surfaces that change
// frontend files on disk:
//   - Terminal (PTY 'exit'/'close'): the agent finished a command that
//     may have written/changed project files.
//   - File explorer save (FilePreviewDialog onSaved): user edited a file.
//
// NOTE: the Hermes core (Node) cannot post to a BroadcastChannel directly.
// The honest integration point is the browser UI that already observes
// these mutations; this module is the single publish helper for both.

const PREVIEW_SYNC_CHANNEL = 'hermes-preview-sync'

let cachedChannel: BroadcastChannel | null = null
let cachedSupported = true

function getChannel(): BroadcastChannel | null {
  if (!cachedSupported) return null
  if (cachedChannel) return cachedChannel
  try {
    cachedChannel = new BroadcastChannel(PREVIEW_SYNC_CHANNEL)
  } catch {
    // Older browsers / non-browser context — producer is a no-op.
    cachedSupported = false
    cachedChannel = null
  }
  return cachedChannel
}

/**
 * Notify the BrowserPreview pane that project files mutated and it should
 * hard-reload the live frontend. Safe to call from any browser UI surface;
 * no-ops if BroadcastChannel is unavailable.
 */
export function notifyPreviewMutated(source: 'terminal' | 'file-explorer'): void {
  const channel = getChannel()
  if (!channel) return
  try {
    channel.postMessage({ type: 'mutated', source, at: Date.now() })
  } catch {
    // Ignore — preview auto-refresh is best-effort.
  }
}
