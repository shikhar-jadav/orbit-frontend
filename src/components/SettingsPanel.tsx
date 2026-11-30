import { lazy, Suspense, useEffect, useState } from 'react'
import { Icon } from './Icon'
import type { AuthUser, SettingsSection, UserPreferences } from './types'
import './SettingsPanel.css'

const AccountPanel = lazy(() =>
  import('./AccountPanel').then((module) => ({ default: module.AccountPanel })),
)
const CapabilitiesSection = lazy(() =>
  import('./CapabilitiesSection').then((module) => ({ default: module.CapabilitiesSection })),
)
const ConnectedAccountsSection = lazy(() =>
  import('./ConnectedAccountsSection').then((module) => ({ default: module.ConnectedAccountsSection })),
)

type SettingsPanelProps = {
  user: AuthUser
  unusedRecoveryCodes: number
  preferences: UserPreferences
  onPreferencesUpdated: (prefs: UserPreferences) => void
  onClose: () => void
  onUserUpdated: (user: AuthUser) => void
  onRecoveryCodesCountUpdated: (count: number) => void
  onLoggedOut: (notice?: string, opts?: { revokeAll?: boolean; forgetUser?: boolean }) => void
  onUnauthorized: () => void
  onNavigateMarketplace?: (connectorId?: string) => void
  initialSection?: SettingsSection
  initialCapabilitiesTab?: 'skills' | 'connectors'
}

type NavEntry = {
  id: SettingsSection
  label: string
  iconName: 'settings' | 'palette' | 'shield' | 'puzzle' | 'zap' | 'link'
  keywords: string
}

const NAV_ENTRIES: NavEntry[] = [
  {
    id: 'general',
    label: 'General',
    iconName: 'settings',
    keywords: 'general language send shortcut enter ctrl keyboard chat',
  },
  {
    id: 'appearance',
    label: 'Appearance',
    iconName: 'palette',
    keywords: 'appearance theme dark oled surface contrast colors',
  },
  {
    id: 'account',
    label: 'Account & Security',
    iconName: 'shield',
    keywords: 'account security login profile avatar email password recovery codes sessions users delete',
  },
  {
    id: 'security',
    label: 'Approvals & Rules',
    iconName: 'shield',
    keywords: 'security approvals auto review custom rules allow ask first permissions',
  },
  {
    id: 'capabilities',
    label: 'Capabilities',
    iconName: 'puzzle',
    keywords: 'capabilities skills connectors mcp tools plugins upload create custom',
  },
  {
    id: 'integrations',
    label: 'Connected Accounts',
    iconName: 'link',
    keywords: 'connected accounts integrations oauth github slack gmail events triggers disconnect',
  },
]

export function SettingsPanel({
  user,
  unusedRecoveryCodes,
  preferences,
  onPreferencesUpdated,
  onClose,
  onUserUpdated,
  onRecoveryCodesCountUpdated,
  onLoggedOut,
  onUnauthorized,
  onNavigateMarketplace,
  initialSection = 'general',
  initialCapabilitiesTab = 'skills',
}: SettingsPanelProps) {
  const [activeSection, setActiveSection] = useState<SettingsSection>(initialSection)
  const [navSearch, setNavSearch] = useState('')
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [prefsSavedNotice, setPrefsSavedNotice] = useState('')
  const [childModalOpen, setChildModalOpen] = useState(false)
  const [approvalRules, setApprovalRules] = useState<Array<{ id: string; effect: 'allow' | 'ask'; description: string; enabled: boolean }>>([])
  const [rulesLoading, setRulesLoading] = useState(false)
  const [rulesSaving, setRulesSaving] = useState(false)
  const [rulesError, setRulesError] = useState('')
  const [newRuleEffect, setNewRuleEffect] = useState<'allow' | 'ask'>('ask')
  const [newRuleDescription, setNewRuleDescription] = useState('')

  useEffect(() => {
    if (activeSection !== 'security') return
    let cancelled = false
    // Defer the loading-state transition out of the synchronous effect body.
    void Promise.resolve().then(() => {
      if (!cancelled) setRulesLoading(true)
    })
    fetch('/settings/approval-rules', { credentials: 'include' })
      .then(async (response) => {
        if (response.status === 401) { onUnauthorized(); return null }
        if (!response.ok) throw new Error('Could not load Custom Rules.')
        return response.json() as Promise<{ rules?: Array<{ id: string; effect: 'allow' | 'ask'; description: string; enabled: boolean }> }>
      })
      .then((data) => { if (!cancelled && data) setApprovalRules(data.rules || []) })
      .catch((error) => { if (!cancelled) setRulesError(error instanceof Error ? error.message : 'Could not load Custom Rules.') })
      .finally(() => { if (!cancelled) setRulesLoading(false) })
    return () => { cancelled = true }
  }, [activeSection, onUnauthorized])

  async function saveApprovalRules(nextRules: typeof approvalRules) {
    setRulesSaving(true)
    setRulesError('')
    try {
      const response = await fetch('/settings/approval-rules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ rules: nextRules }),
      })
      if (response.status === 401) { onUnauthorized(); return }
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(String(data.detail || 'Could not save Custom Rules.'))
      setApprovalRules(data.rules || nextRules)
    } catch (error) {
      setRulesError(error instanceof Error ? error.message : 'Could not save Custom Rules.')
    } finally {
      setRulesSaving(false)
    }
  }

  async function addApprovalRule() {
    const description = newRuleDescription.trim()
    if (!description || approvalRules.length >= 20) return
    const next = [...approvalRules, {
      id: `rule-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      effect: newRuleEffect,
      description,
      enabled: true,
    }]
    await saveApprovalRules(next)
    setNewRuleDescription('')
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !childModalOpen) {
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose, childModalOpen])

  async function savePreferences(patch: Partial<UserPreferences>) {
    const optimistic = { ...preferences, ...patch }
    onPreferencesUpdated(optimistic)
    setSavingPrefs(true)
    setPrefsSavedNotice('')
    try {
      const res = await fetch('/settings/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      if (res.status === 401) {
        onUnauthorized()
        return
      }
      if (res.ok) {
        const saved = (await res.json()) as UserPreferences
        onPreferencesUpdated(saved)
        setPrefsSavedNotice('Saved')
        window.setTimeout(() => setPrefsSavedNotice(''), 1800)
      }
    } catch {
      // keep optimistic update
    } finally {
      setSavingPrefs(false)
    }
  }

  const query = navSearch.trim().toLowerCase()
  const filteredNav = NAV_ENTRIES.filter(
    (item) =>
      !query ||
      item.label.toLowerCase().includes(query) ||
      item.keywords.includes(query),
  )

  return (
    <div className="sp-overlay" role="dialog" aria-modal="true" aria-label="Settings">
      <aside className="sp-sidebar" aria-label="Settings navigation">
        <div className="sp-sidebar-top">
          <button type="button" className="sp-back-btn" onClick={onClose}>
            <Icon name="chevronLeft" size={16} />
            <span>Back to app</span>
          </button>
        </div>

        <div className="sp-nav-search-wrap">
          <Icon name="search" size={13} />
          <input
            className="sp-nav-search"
            placeholder="Search"
            aria-label="Search settings"
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
          />
          {navSearch && (
            <button
              type="button"
              className="sp-search-clear"
              onClick={() => setNavSearch('')}
              aria-label="Clear settings search"
            >
              <Icon name="close" size={12} />
            </button>
          )}
        </div>

        <div className="sp-nav-group-label">Personal</div>
        <nav className="sp-nav" role="navigation">
          {filteredNav.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sp-nav-item${activeSection === item.id ? ' active' : ''}`}
              onClick={() => setActiveSection(item.id)}
            >
              <span className="sp-nav-icon">
                <Icon name={item.iconName} size={16} />
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="sp-content">
        {activeSection === 'general' && (
          <div className="sp-section-content sp-section-narrow">
            <div className="sp-section-header-row">
              <h2 className="sp-section-title">General</h2>
              {prefsSavedNotice && (
                <span className="sp-saved-pill">
                  <Icon name="check" size={12} />
                  <span>{prefsSavedNotice}</span>
                </span>
              )}
            </div>

            <div className="sp-settings-group">
              <h3 className="sp-group-title">General</h3>
              <div className="sp-card-stack">
                <div className="sp-card-row">
                  <div className="sp-setting-text">
                    <strong>Language</strong>
                    <p>Language for the app UI</p>
                  </div>
                  <select
                    aria-label="Language"
                    className="sp-pill-select"
                    disabled={savingPrefs}
                    value={preferences.language}
                    onChange={(e) => void savePreferences({ language: e.target.value })}
                  >
                    <option value="auto">Auto detect</option>
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                    <option value="es">Spanish</option>
                    <option value="fr">French</option>
                    <option value="ja">Japanese</option>
                  </select>
                </div>

                <div className="sp-card-row">
                  <div className="sp-setting-text">
                    <strong>Send shortcut</strong>
                    <p>Choose when Enter sends a prompt or inserts a new line</p>
                  </div>
                  <select
                    aria-label="Send shortcut"
                    className="sp-pill-select"
                    disabled={savingPrefs}
                    value={preferences.send_shortcut}
                    onChange={(e) =>
                      void savePreferences({
                        send_shortcut: e.target.value as 'enter' | 'ctrl_enter',
                      })
                    }
                  >
                    <option value="enter">Enter</option>
                    <option value="ctrl_enter">Ctrl + Enter</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'appearance' && (
          <div className="sp-section-content sp-section-narrow">
            <div className="sp-section-header-row">
              <h2 className="sp-section-title">Appearance</h2>
              {prefsSavedNotice && (
                <span className="sp-saved-pill">
                  <Icon name="check" size={12} />
                  <span>{prefsSavedNotice}</span>
                </span>
              )}
            </div>

            <div className="sp-settings-group">
              <h3 className="sp-group-title">Surface</h3>
              <div className="sp-card-stack">
                <div className="sp-card-row">
                  <div className="sp-setting-text">
                    <strong>Theme surface</strong>
                    <p>Adjust workspace background contrast across Orbit Agent Studio</p>
                  </div>
                  <select
                    aria-label="Theme surface"
                    className="sp-pill-select"
                    disabled={savingPrefs}
                    value={preferences.appearance}
                    onChange={(e) =>
                      void savePreferences({
                        appearance: e.target.value as 'dark' | 'midnight',
                      })
                    }
                  >
                    <option value="dark">Cosmic Charcoal</option>
                    <option value="midnight">Midnight OLED</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'security' && (
          <div className="sp-section-content sp-section-narrow">
            <div className="sp-section-header-row">
              <div>
                <h2 className="sp-section-title">Approvals &amp; Custom Rules</h2>
                <p className="sp-security-intro">Choose when Orbit can act automatically and when it must ask first. Rules are personal to your account and apply to your Bots and routines too.</p>
              </div>
            </div>
            <div className="sp-security-note">
              <Icon name="shield" size={16} />
              <span>Critical actions always require a fresh approval. Ask First overrides Allow when both rules match.</span>
            </div>
            <div className="sp-settings-group">
              <h3 className="sp-group-title">Custom Rules <span className="sp-rule-limit">{approvalRules.length}/20</span></h3>
              <p className="sp-security-help">Write rules in plain language, for example “Always ask before sending emails” or “Allow read-only GitHub issue lookups”. Each rule can contain up to 1,000 characters.</p>
              {rulesError && <p className="sp-security-error" role="alert">{rulesError}</p>}
              {rulesLoading ? <div className="sp-loading">Loading approval rules…</div> : (
                <div className="sp-rule-list">
                  {approvalRules.map((rule) => (
                    <article className="sp-rule-item" key={rule.id}>
                      <div className="sp-rule-main">
                        <span className={`sp-rule-effect ${rule.effect}`}>{rule.effect === 'allow' ? 'Allow' : 'Ask First'}</span>
                        <p>{rule.description}</p>
                        {!rule.enabled && <small>Disabled</small>}
                      </div>
                      <div className="sp-rule-actions">
                        <button type="button" disabled={rulesSaving} onClick={() => void saveApprovalRules(approvalRules.map((item) => item.id === rule.id ? { ...item, enabled: !item.enabled } : item))}>{rule.enabled ? 'Disable' : 'Enable'}</button>
                        <button type="button" disabled={rulesSaving} onClick={() => void saveApprovalRules(approvalRules.filter((item) => item.id !== rule.id))}>Delete</button>
                      </div>
                    </article>
                  ))}
                  {!approvalRules.length && <p className="sp-security-empty">No Custom Rules yet. Add one below.</p>}
                </div>
              )}
              <div className="sp-rule-editor">
                <select aria-label="Rule behavior" value={newRuleEffect} onChange={(event) => setNewRuleEffect(event.target.value as 'allow' | 'ask')} disabled={rulesSaving}>
                  <option value="ask">Ask First</option>
                  <option value="allow">Allow</option>
                </select>
                <textarea value={newRuleDescription} onChange={(event) => setNewRuleDescription(event.target.value.slice(0, 1000))} placeholder="Describe when this rule should apply…" rows={3} maxLength={1000} disabled={rulesSaving || approvalRules.length >= 20} />
                <div className="sp-rule-editor-footer">
                  <span>{newRuleDescription.length}/1000</span>
                  <button type="button" disabled={rulesSaving || !newRuleDescription.trim() || approvalRules.length >= 20} onClick={() => void addApprovalRule()}>{rulesSaving ? 'Saving…' : 'Add rule'}</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'account' && (
          <div className="sp-section-content">
            <h2 className="sp-section-title">Account &amp; Security</h2>
            <Suspense fallback={<div className="sp-loading">Loading account settings…</div>}>
              <AccountPanel
                key={user.user_id}
                user={user}
                unusedRecoveryCodes={unusedRecoveryCodes}
                onUserUpdated={onUserUpdated}
                onRecoveryCodesCountUpdated={onRecoveryCodesCountUpdated}
                onLoggedOut={onLoggedOut}
                onUnauthorized={onUnauthorized}
                embedded
              />
            </Suspense>
          </div>
        )}

        {activeSection === 'capabilities' && (
          <div className="sp-section-content sp-section-wide">
            <h2 className="sp-section-title">Capabilities</h2>
            <Suspense fallback={<div className="sp-loading">Loading capabilities…</div>}>
              <CapabilitiesSection
                onNavigateMarketplace={onNavigateMarketplace}
                onCloseSettings={onClose}
                onModalOpenChange={setChildModalOpen}
                initialTab={initialCapabilitiesTab}
              />
            </Suspense>
          </div>
        )}

        {activeSection === 'integrations' && (
          <div className="sp-section-content sp-section-wide">
            <h2 className="sp-section-title">Connected Accounts</h2>
            <Suspense fallback={<div className="sp-loading">Loading connected accounts…</div>}>
              <ConnectedAccountsSection onUnauthorized={onUnauthorized} />
            </Suspense>
          </div>
        )}
      </main>
    </div>
  )
}
