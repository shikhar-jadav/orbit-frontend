import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Icon } from './Icon'
import type { BotProfile, Thread } from './types'
import './BotWorkspaceView.css'

type BotWorkspaceViewProps = {
  bot: BotProfile
  onListBotThreads: (
    botId: string,
    offset: number,
  ) => Promise<{ items: Thread[]; has_more: boolean; next_offset: number }>
  onOpenSession: (threadId: string) => void
  onStartNewSession: (botId: string, initialPrompt?: string) => Promise<void>
  onEditBot: (bot: BotProfile) => void
  onOpenCapabilities: (bot: BotProfile) => void
  sendShortcut?: 'enter' | 'ctrl_enter'
}

function formatSessionDate(iso?: string): string {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  } catch {
    return ''
  }
}

export function BotWorkspaceView({
  bot,
  onListBotThreads,
  onOpenSession,
  onStartNewSession,
  onEditBot,
  onOpenCapabilities,
  sendShortcut = 'enter',
}: BotWorkspaceViewProps) {
  const [prompt, setPrompt] = useState('')
  const [starting, setStarting] = useState(false)
  const [sessions, setSessions] = useState<Thread[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [offset, setOffset] = useState(0)
  const [error, setError] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  const loadSessions = useCallback(
    async (nextOffset = 0, append = false) => {
      if (append) setLoadingMore(true)
      else setLoading(true)
      setError('')
      try {
        const res = await onListBotThreads(bot.id, nextOffset)
        setSessions((prev) => (append ? [...prev, ...res.items] : res.items))
        setOffset(res.next_offset)
        setHasMore(res.has_more)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load bot sessions.')
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [bot.id, onListBotThreads],
  )

  useEffect(() => {
    setPrompt('')
    void loadSessions(0, false)
  }, [bot.id, loadSessions])

  async function handleSubmit(event?: FormEvent) {
    if (event) event.preventDefault()
    const trimmed = prompt.trim()
    if (!trimmed || starting) return
    setStarting(true)
    try {
      await onStartNewSession(bot.id, trimmed)
    } finally {
      setStarting(false)
    }
  }

  const caps = bot.capabilities
  const builtinTools = Array.isArray(caps?.builtin_tools) ? caps.builtin_tools : []
  const connectorIds = Array.isArray(caps?.connector_ids) ? caps.connector_ids : []
  const skillIds = Array.isArray(caps?.skill_ids) ? caps.skill_ids : []

  return (
    <div className="bot-hub-scroll">
      <div className="bot-hub-container">
        {/* Header */}
        <header className="bot-hub-header">
          <div className="bot-hub-identity">
            <div className="bot-hub-avatar" aria-hidden="true">
              <Icon name="sparkles" size={20} />
            </div>
            <div className="bot-hub-title-block">
              <div className="bot-hub-title-row">
                <h1>{bot.name}</h1>
                <span className="bot-hub-pill">Independent Agent</span>
              </div>
              <p className="bot-hub-description">
                {bot.description?.trim() ||
                  'Dedicated workspace, private long-term memory, and scoped capabilities.'}
              </p>
            </div>
          </div>
          <div className="bot-hub-header-actions">
            <button
              type="button"
              className="bot-hub-btn"
              onClick={() => onEditBot(bot)}
            >
              <Icon name="edit" size={14} />
              <span>Instructions</span>
            </button>
            <button
              type="button"
              className="bot-hub-btn"
              onClick={() => onOpenCapabilities(bot)}
            >
              <Icon name="settings" size={14} />
              <span>Capabilities</span>
            </button>
          </div>
        </header>

        {/* Grok-style New Chat Composer */}
        <form className="bot-hub-composer" onSubmit={(e) => void handleSubmit(e)}>
          <textarea
            ref={textareaRef}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value)
              e.target.style.height = 'auto'
              e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              if (sendShortcut === 'ctrl_enter' ? e.ctrlKey || e.metaKey : !e.shiftKey) {
                e.preventDefault()
                void handleSubmit()
              }
            }}
            placeholder={
              sendShortcut === 'ctrl_enter'
                ? `Start a new chat with ${bot.name}… (Ctrl+Enter to send)`
                : `Start a new chat with ${bot.name}…`
            }
            rows={2}
            disabled={starting}
            aria-label={`Message ${bot.name}`}
          />
          <div className="bot-hub-composer-footer">
            <span className="bot-hub-composer-hint">
              Runs in {bot.name}&apos;s isolated memory &amp; workspace
            </span>
            <button
              type="submit"
              className={`bot-hub-send-btn ${prompt.trim() ? 'active' : ''}`}
              disabled={!prompt.trim() || starting}
              aria-label={`Send to ${bot.name}`}
            >
              <Icon name="arrowUp" size={15} />
            </button>
          </div>
        </form>

        {/* Two-column Grok-style Body: Sessions + Bot Context */}
        <div className="bot-hub-grid">
          <section className="bot-hub-panel" aria-label={`${bot.name} sessions`}>
            <div className="bot-hub-panel-header">
              <h2>Sessions</h2>
              <button
                type="button"
                className="bot-hub-link-btn"
                disabled={starting}
                onClick={() => void onStartNewSession(bot.id)}
              >
                <Icon name="plus" size={13} />
                <span>Blank session</span>
              </button>
            </div>

            {loading && <p className="bot-hub-muted">Loading sessions…</p>}
            {error && (
              <p className="bot-hub-error" role="alert">
                {error}
              </p>
            )}

            {!loading && !error && !sessions.length && (
              <div className="bot-hub-empty-sessions">
                <Icon name="chat" size={20} />
                <p>No sessions with {bot.name} yet. Send a message above to start one.</p>
              </div>
            )}

            <div className="bot-hub-session-list">
              {sessions.map((session) => (
                <button
                  type="button"
                  key={session.thread_id}
                  className="bot-hub-session-card"
                  onClick={() => onOpenSession(session.thread_id)}
                >
                  <div className="bot-hub-session-main">
                    <Icon name="chat" size={14} />
                    <span className="bot-hub-session-title">
                      {session.preview?.trim() ||
                        (session.message_count > 0 ? session.title : 'New session')}
                    </span>
                  </div>
                  <div className="bot-hub-session-meta">
                    <span>{session.message_count} msgs</span>
                    {session.updated_at && <span>{formatSessionDate(session.updated_at)}</span>}
                  </div>
                </button>
              ))}
            </div>

            {hasMore && (
              <button
                type="button"
                className="bot-hub-load-more"
                disabled={loadingMore}
                onClick={() => void loadSessions(offset, true)}
              >
                {loadingMore ? 'Loading…' : 'Load more sessions'}
              </button>
            )}
          </section>

          <aside className="bot-hub-panel bot-hub-context-panel" aria-label={`${bot.name} configuration`}>
            <div className="bot-hub-panel-header">
              <h2>Instructions &amp; Context</h2>
              <button type="button" className="bot-hub-link-btn" onClick={() => onEditBot(bot)}>
                Edit
              </button>
            </div>

            <div className="bot-hub-context-block">
              <h3>Standing Instructions</h3>
              <p className="bot-hub-instructions-preview">
                {bot.instructions?.trim() || 'No custom instructions set.'}
              </p>
            </div>

            {bot.personality?.trim() && (
              <div className="bot-hub-context-block">
                <h3>Personality</h3>
                <p className="bot-hub-instructions-preview">{bot.personality}</p>
              </div>
            )}

            <div className="bot-hub-context-block">
              <h3>Assigned Capabilities</h3>
              <div className="bot-hub-cap-pills">
                <span className="bot-hub-cap-chip">{builtinTools.length} built-in tools</span>
                <span className="bot-hub-cap-chip">{connectorIds.length} connectors</span>
                <span className="bot-hub-cap-chip">{skillIds.length} skills</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
