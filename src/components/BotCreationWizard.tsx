import { useEffect, useMemo, useState } from 'react'
import type { BotCapabilities, BotCapabilityCatalog, BotProfile, ToolPermissionLevel } from './types'
import './BotCreationWizard.css'

type Props = {
  initialBot?: BotProfile
  onClose: () => void
  onSubmit: (value: {
    name: string
    description: string
    instructions: string
    personality: string
    capabilities: BotCapabilities
  }) => Promise<void>
}

const permissionLabels: Record<ToolPermissionLevel, string> = {
  allow: 'Allow',
  approval: 'Ask every time',
  block: 'Block',
}

function recommendCapabilities(text: string, catalog: BotCapabilityCatalog) {
  const query = text.toLowerCase()
  const connectorTerms: Record<string, string[]> = {
    github: ['github', 'repository', 'repo', 'pull request', 'issue', 'code review', 'commit'],
    gmail: ['gmail', 'email', 'inbox', 'mail'],
    google: ['google drive', 'docs', 'sheets', 'calendar'],
    slack: ['slack', 'channel', 'team message'],
    notion: ['notion', 'knowledge base', 'wiki'],
    browser: ['website', 'web research', 'browse', 'internet', 'research'],
  }
  const connectorIds = catalog.connectors
    .filter((item) => {
      const text = [item.id, item.name, item.description, ...(item.capabilities || [])].join(' ').toLowerCase()
      return Object.entries(connectorTerms).some(([key, terms]) =>
        terms.some((term) => query.includes(term)) && (text.includes(key) || terms.some((term) => text.includes(term))),
      )
    })
    .map((item) => item.id)
  const skillIds = catalog.skills
    .filter((item) => {
      if (!item.is_installed) return false
      const searchable = [item.name, item.description, item.category].join(' ').toLowerCase()
      return searchable.split(/[^a-z0-9]+/).some((word) => word.length > 3 && query.includes(word))
    })
    .map((item) => item.id)
  return { connectorIds, skillIds }
}

export function BotCreationWizard({ initialBot, onClose, onSubmit }: Props) {
  const editing = Boolean(initialBot)
  const [step, setStep] = useState(0)
  const [name, setName] = useState(initialBot?.name || '')
  const [description, setDescription] = useState(initialBot?.description || '')
  const [instructions, setInstructions] = useState(initialBot?.instructions || '')
  const [personality, setPersonality] = useState(initialBot?.personality || '')
  const [catalog, setCatalog] = useState<BotCapabilityCatalog | null>(null)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [capabilities, setCapabilities] = useState<BotCapabilities>({
    builtin_tools: initialBot?.capabilities?.builtin_tools || [],
    connector_ids: initialBot?.capabilities?.connector_ids || [],
    skill_ids: initialBot?.capabilities?.skill_ids || [],
    tool_permissions: initialBot?.capabilities?.tool_permissions || {},
  })

  useEffect(() => {
    let active = true
    fetch('/api/bots/capabilities/catalog', { credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load the capabilities catalog.')
        return (await response.json()) as BotCapabilityCatalog
      })
      .then((data) => {
        if (!active) return
        setCatalog(data)
        setCapabilities((current) => ({
          ...current,
          builtin_tools: current.builtin_tools.length
            ? current.builtin_tools
            : data.builtin_tools.map((tool) => tool.id),
        }))
      })
      .catch((err: unknown) => {
        if (active) setCatalogError(err instanceof Error ? err.message : 'Could not load capabilities.')
      })
      .finally(() => {
        if (active) setCatalogLoading(false)
      })
    return () => { active = false }
  }, [])

  const recommendations = useMemo(() => {
    if (!catalog) return { connectorIds: [], skillIds: [] }
    return recommendCapabilities([name, description, instructions].join(' '), catalog)
  }, [catalog, name, description, instructions])

  const selectedConnectors = useMemo(
    () => catalog?.connectors.filter((item) => capabilities.connector_ids.includes(item.id)) || [],
    [catalog, capabilities.connector_ids],
  )
  const selectedSkills = useMemo(
    () => catalog?.skills.filter((item) => capabilities.skill_ids.includes(item.id)) || [],
    [catalog, capabilities.skill_ids],
  )

  function toggleValue(key: 'builtin_tools' | 'connector_ids' | 'skill_ids', value: string) {
    setCapabilities((current) => {
      const values = current[key]
      const next = values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
      return { ...current, [key]: next }
    })
  }

  function applyRecommendations() {
    if (!catalog) return
    setCapabilities((current) => ({
      ...current,
      builtin_tools: catalog.builtin_tools.map((tool) => tool.id),
      connector_ids: [...new Set([...current.connector_ids, ...recommendations.connectorIds])],
      skill_ids: [...new Set([...current.skill_ids, ...recommendations.skillIds])],
    }))
  }

  function setToolPermission(connectorId: string, toolName: string, permission: ToolPermissionLevel) {
    setCapabilities((current) => ({
      ...current,
      tool_permissions: { ...current.tool_permissions, [`${connectorId}:${toolName}`]: permission },
    }))
  }

  function setBuiltinToolPermission(toolName: string, permission: string) {
    const key = `builtin:${toolName}`
    setCapabilities((current) => {
      const next = { ...current.tool_permissions }
      if (permission === 'inherit') delete next[key]
      else next[key] = permission as ToolPermissionLevel
      return { ...current, tool_permissions: next }
    })
  }

  async function submit() {
    if (saving) return
    if (!name.trim() || !instructions.trim()) {
      setError('Add a name and instructions before continuing.')
      setStep(0)
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        instructions: instructions.trim(),
        personality: personality.trim(),
        capabilities,
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this Bot.')
    } finally {
      setSaving(false)
    }
  }

  const steps = ['Identity', 'Capabilities', 'Permissions', 'Review']
  const mandatoryTools = new Set(['manage_memory', 'search_available_tools'])

  return (
    <div className="bot-wizard-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose()
    }}>
      <section className="bot-wizard" role="dialog" aria-modal="true" aria-labelledby="bot-wizard-title">
        <header className="bot-wizard-header">
          <div>
            <div className="bot-wizard-eyebrow">{editing ? 'BOT CONFIGURATION' : 'NEW ORBIT BOT'}</div>
            <h2 id="bot-wizard-title">{editing ? 'Configure your Bot' : 'Create a new Bot'}</h2>
            <p>{editing ? 'Update its job, capabilities and access.' : 'Give your AI teammate a job and the capabilities to do it.'}</p>
          </div>
          <button type="button" className="bot-wizard-close" onClick={onClose} disabled={saving} aria-label="Close">×</button>
        </header>

        <nav className="bot-wizard-steps" aria-label="Creation steps">
          {steps.map((label, index) => (
            <button key={label} type="button" className={index === step ? 'active' : index < step ? 'complete' : ''} onClick={() => {
              if (index <= step || (name.trim() && instructions.trim())) setStep(index)
            }}>
              <span>{index + 1}</span>{label}
            </button>
          ))}
        </nav>

        <div className="bot-wizard-content">
          {step === 0 && (
            <div className="bot-wizard-fields">
              <label className="bot-wizard-field">
                <span>Bot name</span>
                <input autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={60} placeholder="e.g. GitHub Engineer" />
              </label>
              <label className="bot-wizard-field">
                <span>What is this Bot responsible for?</span>
                <input value={description} onChange={(event) => setDescription(event.target.value)} maxLength={240} placeholder="Reviews code and manages repository work" />
              </label>
              <label className="bot-wizard-field">
                <span>Instructions</span>
                <textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} maxLength={12000} rows={5} placeholder="Describe its responsibilities, goals, boundaries and how it should complete tasks..." />
              </label>
              <label className="bot-wizard-field">
                <span>Personality and working style <small>Optional</small></span>
                <textarea value={personality} onChange={(event) => setPersonality(event.target.value)} maxLength={4000} rows={3} placeholder="Concise, careful, explains decisions and verifies its work..." />
              </label>
            </div>
          )}

          {step === 1 && (
            <div className="bot-wizard-capabilities">
              <div className="bot-wizard-section-intro">
                <div><strong>Suggested capabilities</strong><p>Based on the Bot's name and instructions. Review and change every selection.</p></div>
                <button type="button" className="bot-wizard-secondary" onClick={applyRecommendations} disabled={!catalog}>Apply recommendations</button>
              </div>
              {catalogLoading && <p className="bot-wizard-muted">Loading your tools, connectors and installed skills…</p>}
              {catalogError && <p className="bot-wizard-error">{catalogError}</p>}
              {catalog && (
                <>
                  <section className="bot-wizard-group">
                    <div className="bot-wizard-group-heading"><strong>Built-in tools</strong><span>Available inside Orbit</span></div>
                    <div className="bot-wizard-option-grid">
                      {catalog.builtin_tools.map((tool) => (
                        <label className="bot-wizard-option" key={tool.id}>
                          <input type="checkbox" checked={capabilities.builtin_tools.includes(tool.id)} disabled={mandatoryTools.has(tool.id)} onChange={() => toggleValue('builtin_tools', tool.id)} />
                          <span><b>{tool.name}</b><small>{tool.description || 'Orbit built-in capability'}</small></span>
                          {mandatoryTools.has(tool.id) && <em>Core</em>}
                        </label>
                      ))}
                    </div>
                  </section>
                  <section className="bot-wizard-group">
                    <div className="bot-wizard-group-heading"><strong>Connected services</strong><span>Account connections, granted per Bot</span></div>
                    <div className="bot-wizard-option-list">
                      {catalog.connectors.map((connector) => {
                        const selected = capabilities.connector_ids.includes(connector.id)
                        const connected = Boolean(connector.is_connected || connector.is_authenticated || connector.status === 'active')
                        const recommended = recommendations.connectorIds.includes(connector.id)
                        return (
                          <label className="bot-wizard-option" key={connector.id}>
                            <input type="checkbox" checked={selected} onChange={() => toggleValue('connector_ids', connector.id)} />
                            <span><b>{connector.name}{recommended && <em className="bot-wizard-recommended">Recommended</em>}</b><small>{connector.description || connector.category}</small></span>
                            <em className={connected ? 'connected' : 'not-connected'}>{connected ? 'Connected' : 'Connect when needed'}</em>
                          </label>
                        )
                      })}
                      {!catalog.connectors.length && <p className="bot-wizard-muted">No connectors are listed in Marketplace yet.</p>}
                    </div>
                  </section>
                  <section className="bot-wizard-group">
                    <div className="bot-wizard-group-heading"><strong>Installed skills</strong><span>Reusable workflows and instructions</span></div>
                    <div className="bot-wizard-option-list">
                      {catalog.skills.filter((skill) => skill.is_installed).map((skill) => (
                        <label className="bot-wizard-option" key={skill.id}>
                          <input type="checkbox" checked={capabilities.skill_ids.includes(skill.id)} onChange={() => toggleValue('skill_ids', skill.id)} />
                          <span><b>{skill.name}{recommendations.skillIds.includes(skill.id) && <em className="bot-wizard-recommended">Recommended</em>}</b><small>{skill.description || skill.category}</small></span>
                          <em>Installed</em>
                        </label>
                      ))}
                      {!catalog.skills.some((skill) => skill.is_installed) && <p className="bot-wizard-muted">Install skills from Marketplace to make them available here.</p>}
                    </div>
                  </section>
                </>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="bot-wizard-permissions">
              <div className="bot-wizard-section-intro"><div><strong>Decide what this Bot can do</strong><p>Connector-level access is separate for every Bot. Sensitive actions should require approval.</p></div></div>
              {catalog?.builtin_tools.length ? (
                <section className="bot-wizard-group">
                  <div className="bot-wizard-group-heading"><strong>Built-in tool permissions</strong><span>Rules for tools provided by Orbit</span></div>
                  {catalog.builtin_tools.filter((tool) => capabilities.builtin_tools.includes(tool.id)).map((tool) => {
                    const key = `builtin:${tool.id}`
                    const permission = capabilities.tool_permissions[key] || 'inherit'
                    return (
                      <div className="bot-wizard-permission-row" key={key}>
                        <span><b>{tool.name}</b><small>{tool.description || 'Orbit built-in tool'}</small></span>
                        <select value={permission} onChange={(event) => setBuiltinToolPermission(tool.id, event.target.value)}>
                          <option value="inherit">Use Orbit defaults</option>
                          <option value="allow">Allow automatically</option>
                          <option value="approval">Ask every time</option>
                          <option value="block">Block</option>
                        </select>
                      </div>
                    )
                  })}
                </section>
              ) : null}
              {selectedConnectors.length === 0 && <p className="bot-wizard-muted">No external services selected. This Bot will only use its selected built-in tools and skills.</p>}
              {selectedConnectors.map((connector) => (
                <section className="bot-wizard-group" key={connector.id}>
                  <div className="bot-wizard-group-heading"><strong>{connector.name}</strong><span>{connector.tools?.length || 0} discovered tools</span></div>
                  {!connector.tools?.length ? (
                    <p className="bot-wizard-muted">Connect this service in Marketplace to discover its individual tools. Access is assigned now and becomes usable after connection.</p>
                  ) : connector.tools.map((tool) => {
                    const key = `${connector.id}:${tool.name}`
                    const accountPermission = connector.tool_permissions?.[tool.name]
                    const botPermission = capabilities.tool_permissions[key]
                    const permission: ToolPermissionLevel = accountPermission === 'block'
                      ? 'block'
                      : accountPermission === 'approval' && botPermission === 'allow'
                        ? 'approval'
                        : botPermission || accountPermission || (tool.readOnlyHint ? 'allow' : 'approval')
                    return (
                      <div className="bot-wizard-permission-row" key={key}>
                        <span><b>{tool.name}</b><small>{tool.description}</small></span>
                        <select value={permission} onChange={(event) => setToolPermission(connector.id, tool.name, event.target.value as ToolPermissionLevel)}>
                          {(['allow', 'approval', 'block'] as ToolPermissionLevel[]).map((value) => (
                            <option key={value} value={value} disabled={accountPermission === 'block' ? value !== 'block' : accountPermission === 'approval' && value === 'allow'}>{permissionLabels[value]}</option>
                          ))}
                        </select>
                      </div>
                    )
                  })}
                </section>
              ))}
              <div className="bot-wizard-security-note">Orbit's backend checks these assignments on every tool call. A Bot cannot grant itself additional access.</div>
            </div>
          )}

          {step === 3 && (
            <div className="bot-wizard-review">
              <div className="bot-wizard-review-card"><small>BOT</small><h3>{name || 'Unnamed Bot'}</h3><p>{description || 'No description provided'}</p><div>{instructions || 'No instructions provided'}</div></div>
              <div className="bot-wizard-review-grid">
                <div><strong>{capabilities.builtin_tools.length}</strong><span>Built-in tools</span></div>
                <div><strong>{capabilities.connector_ids.length}</strong><span>Connected services assigned</span></div>
                <div><strong>{capabilities.skill_ids.length}</strong><span>Skills enabled</span></div>
                <div><strong>{Object.values(capabilities.tool_permissions).filter((value) => value === 'approval').length}</strong><span>Approval rules</span></div>
              </div>
              <div className="bot-wizard-review-list">
                <strong>Assigned services</strong>
                {selectedConnectors.length ? selectedConnectors.map((item) => <span key={item.id}>{item.name}</span>) : <span>No external services</span>}
                <strong>Enabled skills</strong>
                {selectedSkills.length ? selectedSkills.map((item) => <span key={item.id}>{item.name}</span>) : <span>No additional skills</span>}
              </div>
            </div>
          )}
        </div>

        {error && <p className="bot-wizard-error" role="alert">{error}</p>}
        <footer className="bot-wizard-footer">
          <button type="button" className="bot-wizard-secondary" onClick={step === 0 ? onClose : () => setStep((value) => Math.max(0, value - 1))} disabled={saving}>{step === 0 ? 'Cancel' : 'Back'}</button>
          {step < 3 ? (
            <button type="button" className="bot-wizard-primary" onClick={() => {
              if (step === 0 && (!name.trim() || !instructions.trim())) { setError('Name and instructions are required.'); return }
              setError('')
              setStep((value) => Math.min(3, value + 1))
            }} disabled={saving}>Continue</button>
          ) : (
            <button type="button" className="bot-wizard-primary" onClick={() => void submit()} disabled={saving || !name.trim() || !instructions.trim()}>{saving ? 'Saving…' : editing ? 'Save Bot' : 'Create Bot'}</button>
          )}
        </footer>
      </section>
    </div>
  )
}
