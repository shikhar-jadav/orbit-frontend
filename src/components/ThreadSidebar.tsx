import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { Dispatch, RefObject, SetStateAction } from 'react'
import { Icon } from './Icon'
import { BotCreationWizard } from './BotCreationWizard'
import { Tooltip } from './Tooltip'
import type { AuthUser, BotGroup, BotProfile, BotCapabilities, SettingsSection, SidebarThread, Thread } from './types'
import { computeInitials } from './userUtils'
import './ThreadSidebar.css'

type ThreadSidebarProps = {
  user: AuthUser
  sidebarExpanded: boolean
  navigateHome: () => void
  searchOpen: boolean
  setSearchOpen: Dispatch<SetStateAction<boolean>>
  setSidebarOpen: Dispatch<SetStateAction<boolean>>
  searchInputRef: RefObject<HTMLInputElement | null>
  search: string
  setSearch: Dispatch<SetStateAction<string>>
  visibleThreads: SidebarThread[]
  hasMoreThreads: boolean
  loadingMoreThreads: boolean
  onLoadMoreThreads: () => void
  activeThreadId: string | null
  renamingThreadId: string | null
  setRenamingThreadId: Dispatch<SetStateAction<string | null>>
  renameValue: string
  setRenameValue: Dispatch<SetStateAction<string>>
  renameThread: (threadId: string, title: string) => Promise<void>
  threadMenuId: string | null
  setThreadMenuId: Dispatch<SetStateAction<string | null>>
  navigateThread: (threadId: string) => void
  setDeletingThread: Dispatch<SetStateAction<Thread | null>>
  navigateSettings: (section?: SettingsSection) => void
  navigateMarketplace: () => void
  onOpenRoutines: () => void
  unreadRoutinesCount: number
  onRequestLogout: () => void
  onRequestLogoutAll: () => void
  onRequestSwitchAccount: () => void
  onPreloadSettings?: () => void
  onPreloadMarketplace?: () => void
  onPreloadRoutines?: () => void
  bots: BotProfile[]
  groups: BotGroup[]
  primaryBotId?: string | null
  onCreateGroup: (title: string, botIds: string[], coordinatorBotId: string) => Promise<void>
  onOpenGroup: (group: BotGroup) => void
  onSetPrimaryBot: (botId: string) => Promise<void>
  activeBotId?: string | null
  onCreateBot: (name: string, instructions: string, description: string, personality: string, capabilities: BotCapabilities) => Promise<void>
  onUpdateBot: (
    botId: string,
    updates: Partial<Pick<BotProfile, 'name' | 'instructions' | 'description' | 'personality' | 'capabilities'>>,
  ) => Promise<void>
  onDeleteBot: (botId: string) => Promise<void>
  onOpenBot: (bot: BotProfile) => void
}

export function ThreadSidebar(props: ThreadSidebarProps) {
  const {
    user,
    sidebarExpanded,
    navigateHome,
    searchOpen,
    setSearchOpen,
    setSidebarOpen,
    searchInputRef,
    search,
    setSearch,
    visibleThreads,
    hasMoreThreads,
    loadingMoreThreads,
    onLoadMoreThreads,
    activeThreadId,
    renamingThreadId,
    setRenamingThreadId,
    renameValue,
    setRenameValue,
    renameThread,
    threadMenuId,
    setThreadMenuId,
    navigateThread,
    setDeletingThread,
    navigateSettings,
    navigateMarketplace,
    onOpenRoutines,
    unreadRoutinesCount,
    onRequestLogout,
    onRequestLogoutAll,
    onRequestSwitchAccount,
    onPreloadSettings,
    onPreloadMarketplace,
    onPreloadRoutines,
    bots,
    groups,
    primaryBotId = null,
    onCreateGroup,
    onOpenGroup,
    onSetPrimaryBot,
    activeBotId = null,
    onCreateBot,
    onUpdateBot,
    onDeleteBot,
    onOpenBot,
  } = props

  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [createBotOpen, setCreateBotOpen] = useState(false)
  const [createGroupOpen, setCreateGroupOpen] = useState(false)
  const [groupTitle, setGroupTitle] = useState('')
  const [groupBotIds, setGroupBotIds] = useState<string[]>([])
  const [groupCoordinatorId, setGroupCoordinatorId] = useState('')
  const [groupSaving, setGroupSaving] = useState(false)
  const [groupError, setGroupError] = useState('')
  const [capabilitiesBot, setCapabilitiesBot] = useState<BotProfile | null>(null)
  const [editingBot, setEditingBot] = useState<BotProfile | null>(null)
  const [editBotName, setEditBotName] = useState('')
  const [editBotInstructions, setEditBotInstructions] = useState('')
  const [editBotDescription, setEditBotDescription] = useState('')
  const [editBotPersonality, setEditBotPersonality] = useState('')
  const [editBotSaving, setEditBotSaving] = useState(false)
  const [editBotError, setEditBotError] = useState('')
  const [editBotDeleting, setEditBotDeleting] = useState(false)
  const initials = computeInitials(user.display_name)

  useEffect(() => {
    if (!profileMenuOpen) return
    const closeMenu = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.sidebar-footer, .rail-bottom')) {
        setProfileMenuOpen(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeMenu)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeMenu)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [profileMenuOpen])
  async function submitBotSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingBot || editBotSaving) return
    const name = editBotName.trim()
    const instructions = editBotInstructions.trim()
    if (!name || !instructions) return
    setEditBotSaving(true)
    setEditBotError('')
    try {
      await onUpdateBot(editingBot.id, {
        name,
        instructions,
        description: editBotDescription.trim(),
        personality: editBotPersonality.trim(),
      })
      setEditingBot(null)
    } catch (error) {
      setEditBotError(error instanceof Error ? error.message : 'Could not save bot settings.')
    } finally {
      setEditBotSaving(false)
    }
  }

  async function submitBotGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (groupSaving) return
    if (groupBotIds.length < 2) {
      setGroupError('Select at least two Bots.')
      return
    }
    const coordinator = groupCoordinatorId && groupBotIds.includes(groupCoordinatorId)
      ? groupCoordinatorId
      : (primaryBotId && groupBotIds.includes(primaryBotId) ? primaryBotId : groupBotIds[0])
    setGroupSaving(true)
    setGroupError('')
    try {
      await onCreateGroup(groupTitle.trim() || 'New group', groupBotIds, coordinator)
      setCreateGroupOpen(false)
      setGroupTitle('')
      setGroupBotIds([])
      setGroupCoordinatorId('')
    } catch (error) {
      setGroupError(error instanceof Error ? error.message : 'Could not create this group.')
    } finally {
      setGroupSaving(false)
    }
  }

  function toggleGroupBot(botId: string) {
    setGroupBotIds((current) => current.includes(botId)
      ? current.filter((id) => id !== botId)
      : current.length >= 6 ? current : [...current, botId])
    setGroupError('')
  }

  function openBotSettings(bot: BotProfile) {
    setEditingBot(bot)
    setEditBotName(bot.name)
    setEditBotInstructions(bot.instructions)
    setEditBotDescription(bot.description || '')
    setEditBotPersonality(bot.personality || '')
    setEditBotError('')
  }

  return (
    <>
      {sidebarExpanded ? (
        <aside className="sidebar sidebar-full" aria-label="Conversation sidebar">
          <div className="sidebar-header">
            <button className="orbit-brand" onClick={navigateHome} title="Orbit Home">
              <div className="orbit-brand-mark">
                <Icon name="orbit" size={20} />
              </div>
              <div className="orbit-brand-info">
                <span className="orbit-brand-name">Orbit</span>
                <span className="orbit-brand-pill">STUDIO</span>
              </div>
            </button>
            <div className="sidebar-header-actions">
              <Tooltip content="Search sessions">
                <button
                  className="icon-btn"
                  onClick={() => {
                    setSearchOpen((prev) => !prev)
                    window.setTimeout(() => searchInputRef.current?.focus(), 50)
                  }}
                  aria-label="Search sessions"
                >
                  <Icon name="search" size={16} />
                </button>
              </Tooltip>
              <Tooltip content="Collapse sidebar">
                <button
                  className="icon-btn"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Collapse sidebar"
                >
                  <Icon name="panel" size={16} />
                </button>
              </Tooltip>
            </div>
          </div>

          {searchOpen && (
            <div className="search-box">
              <Icon name="search" size={14} />
              <input
                ref={searchInputRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search sessions..."
                aria-label="Search sessions"
              />
              {search && (
                <button className="search-clear-btn" onClick={() => setSearch('')}>
                  <Icon name="close" size={12} />
                </button>
              )}
            </div>
          )}

          <div className="nav-menu">
            <button className="nav-item nav-primary-item" onClick={navigateHome}>
              <Icon name="plus" size={16} />
              <span>New</span>
              <kbd className="nav-shortcut">Ctrl K</kbd>
            </button>
            <button
              className="nav-item"
              onClick={navigateMarketplace}
              onPointerEnter={onPreloadMarketplace}
              onFocus={onPreloadMarketplace}
              title="Skills & Connectors Marketplace"
            >
              <Icon name="store" size={16} />
              <span>Marketplace</span>
            </button>
            <button
              className="nav-item"
              onClick={onOpenRoutines}
              onPointerEnter={onPreloadRoutines}
              onFocus={onPreloadRoutines}
              title="Scheduled Routines & Reminders"
            >
              <Icon name="clock" size={16} />
              <span>Routines</span>
              {unreadRoutinesCount > 0 && (
                <span className="nav-count-badge">{unreadRoutinesCount}</span>
              )}
            </button>
          </div>

          <div className="sidebar-section-divider bot-section-heading">
            <span className="section-label">Bots</span>
            <button type="button" className="bot-create-button" onClick={() => {
              setCreateBotOpen(true)
            }} aria-label="Create bot" title="Create bot">
              <Icon name="plus" size={14} />
            </button>
          </div>
          <div className="bot-list">
            {bots.map((bot) => (
              <div className="bot-entry" key={bot.id}>
                <div className="bot-row-wrap">
                  <button
                    type="button"
                    className={`bot-row ${activeBotId === bot.id ? 'selected' : ''}`}
                    onClick={() => onOpenBot(bot)}
                    title={`Open ${bot.name} DM`}
                  >
                    <Icon name="sparkles" size={15} />
                    <span>{bot.name}</span>
                    {primaryBotId === bot.id && <small className="primary-bot-mark">Primary</small>}
                  </button>
                  <button
                    type="button"
                    className="bot-primary-button"
                    onClick={() => void onSetPrimaryBot(bot.id)}
                    title={primaryBotId === bot.id ? `${bot.name} is your Primary Bot` : `Make ${bot.name} your Primary Bot`}
                    aria-label={primaryBotId === bot.id ? `${bot.name} is Primary Bot` : `Make ${bot.name} Primary Bot`}
                    disabled={primaryBotId === bot.id}
                  >
                    <Icon name="checkCircle" size={13} />
                  </button>
                  <button
                    type="button"
                    className="bot-edit-button"
                    onClick={() => openBotSettings(bot)}
                    title={`Edit ${bot.name} settings`}
                    aria-label={`Edit ${bot.name} settings`}
                  >
                    <Icon name="edit" size={13} />
                  </button>
                </div>
              </div>
            ))}
            {!bots.length && <p className="empty-bots">Your bots will appear here.</p>}
          </div>
          <div className="sidebar-section-divider bot-section-heading">
            <span className="section-label">Group chats</span>
            <button
              type="button"
              className="bot-create-button"
              onClick={() => {
                setGroupBotIds(primaryBotId ? [primaryBotId] : [])
                setGroupCoordinatorId(primaryBotId || '')
                setGroupTitle('')
                setGroupError('')
                setCreateGroupOpen(true)
              }}
              aria-label="Create group chat"
              title="Create group chat"
              disabled={bots.length < 2}
            >
              <Icon name="users" size={14} />
            </button>
          </div>
          <div className="bot-group-list">
            {groups.map((group) => (
              <button
                type="button"
                className={`bot-group-row ${activeThreadId === group.thread_id ? 'selected' : ''}`}
                key={group.thread_id}
                onClick={() => onOpenGroup(group)}
                title={`Open ${group.title}`}
              >
                <span className="bot-group-row-icon"><Icon name="users" size={14} /></span>
                <span className="bot-group-row-copy">
                  <strong>{group.title}</strong>
                  <small>{group.members.map((member) => member.name).join(' · ')}</small>
                </span>
              </button>
            ))}
            {!groups.length && <p className="empty-bots">Create a chat with multiple Bots.</p>}
          </div>
          <div className="sidebar-section-divider">
            <span className="section-label">Recent chats</span>
          </div>

          <div className="recents-scroll">
            {visibleThreads.filter((thread) => !thread.bot_id && !groups.some((group) => group.thread_id === thread.thread_id)).length ? (
              visibleThreads.filter((thread) => !thread.bot_id && !groups.some((group) => group.thread_id === thread.thread_id)).map((thread) => (
                <div
                  className={`recent-item ${thread.depth ? 'branch-thread' : ''} ${
                    thread.thread_id === activeThreadId ? 'selected' : ''
                  } ${
                    renamingThreadId === thread.thread_id ? 'renaming' : ''
                  }`}
                  key={thread.thread_id}
                  style={{ paddingLeft: `${2 + Math.min(thread.depth, 3) * 14}px` }}
                >
                  {renamingThreadId === thread.thread_id ? (
                    <form
                      className="thread-rename-form"
                      onSubmit={(event) => {
                        event.preventDefault()
                        void renameThread(thread.thread_id, renameValue)
                      }}
                    >
                      <input
                        autoFocus
                        aria-label="Conversation name"
                        maxLength={72}
                        required
                        value={renameValue}
                        onChange={(event) => setRenameValue(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Escape') {
                            setRenamingThreadId(null)
                            setRenameValue('')
                          }
                        }}
                      />
                      <button type="submit" className="rename-confirm-btn" title="Save name" aria-label="Save name">
                        <Icon name="check" size={14} />
                      </button>
                      <button
                        type="button"
                        className="rename-cancel-btn"
                        title="Cancel"
                        aria-label="Cancel rename"
                        onClick={() => {
                          setRenamingThreadId(null)
                          setRenameValue('')
                        }}
                      >
                        <Icon name="close" size={14} />
                      </button>
                    </form>
                  ) : (
                    <>
                      <button
                        className="recent-link"
                        onClick={() => navigateThread(thread.thread_id)}
                        title={thread.title?.trim() || 'New chat'}
                      >
                        {thread.parent_thread_id && (
                          <Icon name="branch" size={13} className="branch-thread-icon" />
                        )}
                        <span className="recent-title">{thread.title?.trim() || thread.preview?.trim() || 'New chat'}</span>
                      </button>
                      <div className="thread-actions">
                        <button
                          className="thread-menu-toggle"
                          aria-label={`Options for ${thread.title}`}
                          title="Conversation options"
                          aria-haspopup="menu"
                          aria-expanded={threadMenuId === thread.thread_id}
                          onClick={(event) => {
                            event.stopPropagation()
                            setThreadMenuId((openId) =>
                              openId === thread.thread_id ? null : thread.thread_id,
                            )
                          }}
                        >
                          <Icon name="more" size={16} />
                        </button>
                        {threadMenuId === thread.thread_id && (
                          <div className="thread-menu" role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setRenameValue(thread.title)
                                setRenamingThreadId(thread.thread_id)
                                setThreadMenuId(null)
                              }}
                            >
                              <Icon name="edit" size={14} />
                              <span>Rename</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="thread-menu-delete"
                              onClick={() => {
                                setThreadMenuId(null)
                                setDeletingThread(thread)
                              }}
                            >
                              <Icon name="trash" size={14} />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ))
            ) : (
              <p className="empty-recents">{search ? 'No matching chats.' : 'No recent chats yet.'}</p>
            )}
            {hasMoreThreads && !search && (
              <button
                type="button"
                className="sidebar-load-more"
                onClick={onLoadMoreThreads}
                disabled={loadingMoreThreads}
              >
                {loadingMoreThreads ? 'Loading more sessions…' : 'Load more sessions'}
              </button>
            )}
          </div>

          <div className="sidebar-footer">
            {profileMenuOpen && (
              <div className="profile-menu" role="menu" aria-label="Account menu">
                <div className="profile-menu-header">
                  <div className="profile-menu-name">{user.display_name}</div>
                  <div className="profile-menu-email">{user.email}</div>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onPointerEnter={onPreloadSettings}
                  onFocus={onPreloadSettings}
                  onClick={() => {
                    setProfileMenuOpen(false)
                    navigateSettings('general')
                  }}
                >
                  <Icon name="settings" size={14} />
                  <span>Settings</span>
                </button>
                <div className="profile-menu-divider" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false)
                    onRequestSwitchAccount()
                  }}
                >
                  <Icon name="users" size={14} />
                  <span>Switch account</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false)
                    onRequestLogoutAll()
                  }}
                >
                  <Icon name="shield" size={14} />
                  <span>Log out all devices</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="profile-menu-logout"
                  onClick={() => {
                    setProfileMenuOpen(false)
                    onRequestLogout()
                  }}
                >
                  <Icon name="logOut" size={14} />
                  <span>Log out</span>
                </button>
              </div>
            )}
            <button
              className="profile-row"
              onClick={() => setProfileMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              title="Account & workspace menu"
            >
              <div className="avatar-circle" style={{ background: user.avatar_color }}>
                {initials}
              </div>
              <div className="profile-info">
                <span className="profile-name">{user.display_name}</span>
                <span className="profile-tier">{user.email}</span>
              </div>
              <Icon name="chevron" size={14} className="footer-settings-icon" />
            </button>
          </div>
        </aside>
      ) : (
        /* -------------------- COLLAPSED RAIL -------------------- */
        <aside className="sidebar sidebar-rail" aria-label="Collapsed sidebar">
          <div className="rail-top">
            <Tooltip side="right" content="Expand Orbit sidebar">
              <button className="rail-btn rail-brand-btn" onClick={() => setSidebarOpen(true)} aria-label="Expand Orbit sidebar">
                <Icon name="orbit" size={22} />
              </button>
            </Tooltip>
            <Tooltip side="right" content="New session (⌘K)">
              <button className="rail-btn" onClick={navigateHome} aria-label="New session (⌘K)">
                <Icon name="newchat" size={17} />
              </button>
            </Tooltip>
            <Tooltip side="right" content="Create a bot">
              <button className="rail-btn" onClick={() => {
                setCreateBotOpen(true)
              }} aria-label="Create a bot">
                <Icon name="plus" size={17} />
              </button>
            </Tooltip>
            <Tooltip side="right" content="Marketplace & Skills">
              <button
                className="rail-btn"
                onClick={navigateMarketplace}
                onPointerEnter={onPreloadMarketplace}
                onFocus={onPreloadMarketplace}
                aria-label="Marketplace & Skills"
              >
                <Icon name="store" size={17} />
              </button>
            </Tooltip>
            <Tooltip side="right" content="Scheduled Routines & Reminders">
              <button
                className={`rail-btn ${unreadRoutinesCount > 0 ? 'rail-btn-unread' : ''}`}
                onClick={onOpenRoutines}
                onPointerEnter={onPreloadRoutines}
                onFocus={onPreloadRoutines}
                aria-label="Scheduled Routines & Reminders"
              >
                <Icon name="clock" size={17} />
              </button>
            </Tooltip>
            <Tooltip side="right" content="Search sessions">
              <button
                className="rail-btn"
                onClick={() => {
                  setSidebarOpen(true)
                  setSearchOpen(true)
                  window.setTimeout(() => searchInputRef.current?.focus(), 50)
                }}
                aria-label="Search sessions"
              >
                <Icon name="search" size={17} />
              </button>
            </Tooltip>
            <Tooltip side="right" content="Sessions history">
              <button className="rail-btn" onClick={() => setSidebarOpen(true)} aria-label="Sessions history">
                <Icon name="chat" size={17} />
              </button>
            </Tooltip>
          </div>
          <div className="rail-bottom">
            <Tooltip side="right" content="Settings">
              <button
                className="rail-btn"
                onClick={() => navigateSettings('general')}
                onPointerEnter={onPreloadSettings}
                onFocus={onPreloadSettings}
                aria-label="Settings"
              >
                <Icon name="settings" size={16} />
              </button>
            </Tooltip>
            <Tooltip side="right" content="Log out">
              <button className="rail-btn" onClick={onRequestLogout} aria-label="Log out">
                <Icon name="logOut" size={16} />
              </button>
            </Tooltip>
            <Tooltip side="right" content={`${user.display_name} — Settings & Account`}>
              <button
                className="rail-btn rail-avatar"
                onClick={() => navigateSettings('account')}
                onPointerEnter={onPreloadSettings}
                onFocus={onPreloadSettings}
                aria-label={`${user.display_name} — Settings & Account`}
              >
                <div className="avatar-circle-sm" style={{ background: user.avatar_color }}>
                  {initials}
                </div>
              </button>
            </Tooltip>
          </div>
        </aside>
      )}
      {editingBot && (
        <div className="bot-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !editBotSaving) setEditingBot(null)
        }}>
          <form className="bot-create-modal" role="dialog" aria-modal="true" aria-labelledby="bot-settings-title" onSubmit={(event) => void submitBotSettings(event)}>
            <div className="bot-modal-heading">
              <div>
                <h2 id="bot-settings-title">Bot settings</h2>
                <p>Update this bot's identity and standing instructions.</p>
              </div>
              <button type="button" className="bot-modal-close" onClick={() => setEditingBot(null)} disabled={editBotSaving} aria-label="Close">
                <Icon name="close" size={17} />
              </button>
            </div>
            <label className="bot-form-field">
              <span>Name</span>
              <input autoFocus value={editBotName} onChange={(event) => setEditBotName(event.target.value)} maxLength={60} required />
            </label>
            <label className="bot-form-field">
              <span>Description</span>
              <input value={editBotDescription} onChange={(event) => setEditBotDescription(event.target.value)} placeholder="What is this bot responsible for?" maxLength={240} />
            </label>
            <label className="bot-form-field">
              <span>Personality and working style</span>
              <textarea value={editBotPersonality} onChange={(event) => setEditBotPersonality(event.target.value)} placeholder="Tone, communication style and preferred approach..." maxLength={4000} rows={3} />
            </label>
            <label className="bot-form-field">
              <span>Instructions</span>
              <textarea value={editBotInstructions} onChange={(event) => setEditBotInstructions(event.target.value)} maxLength={12000} rows={6} required />
            </label>
            {editBotError && <p className="bot-modal-error" role="alert">{editBotError}</p>}
            <div className="bot-modal-actions bot-modal-actions-with-delete">
              <button
                type="button"
                className="bot-delete-button"
                disabled={editBotSaving || editBotDeleting}
                onClick={async () => {
                  if (!editingBot || editBotDeleting) return
                  const confirmed = window.confirm(`Delete “${editingBot.name}”? This removes the bot from your account. This action cannot be undone.`)
                  if (!confirmed) return
                  setEditBotDeleting(true)
                  setEditBotError('')
                  try {
                    await onDeleteBot(editingBot.id)
                    setEditingBot(null)
                  } catch (error) {
                    setEditBotError(error instanceof Error ? error.message : 'Could not delete this bot.')
                  } finally {
                    setEditBotDeleting(false)
                  }
                }}
              >
                <Icon name="trash" size={14} />
                {editBotDeleting ? 'Deleting…' : 'Delete bot'}
              </button>
              <button type="button" className="bot-modal-cancel" onClick={() => { setCapabilitiesBot(editingBot); setEditingBot(null) }} disabled={editBotSaving || editBotDeleting}>Configure capabilities</button>
              <button type="button" className="bot-modal-cancel" onClick={() => setEditingBot(null)} disabled={editBotSaving || editBotDeleting}>Cancel</button>
              <button type="submit" className="bot-modal-submit" disabled={editBotSaving || editBotDeleting || !editBotName.trim() || !editBotInstructions.trim()}>{editBotSaving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </div>
      )}
      {createBotOpen && (
        <BotCreationWizard
          onClose={() => setCreateBotOpen(false)}
          onSubmit={async (value) => {
            await onCreateBot(value.name, value.instructions, value.description, value.personality, value.capabilities)
          }}
        />
      )}
      {createGroupOpen && (
        <div className="bot-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !groupSaving) setCreateGroupOpen(false)
        }}>
          <form className="bot-create-modal bot-group-create-modal" role="dialog" aria-modal="true" aria-labelledby="bot-group-create-title" onSubmit={(event) => void submitBotGroup(event)}>
            <div className="bot-modal-heading">
              <div>
                <h2 id="bot-group-create-title">Create a group chat</h2>
                <p>Bring 2–6 specialist Bots into one shared conversation.</p>
              </div>
              <button type="button" className="bot-modal-close" onClick={() => setCreateGroupOpen(false)} disabled={groupSaving} aria-label="Close">×</button>
            </div>
            <label className="bot-form-field">
              <span>Group name</span>
              <input autoFocus value={groupTitle} onChange={(event) => setGroupTitle(event.target.value)} maxLength={72} placeholder="e.g. Product launch team" />
            </label>
            <div className="bot-group-picker-heading">
              <strong>Choose Bots</strong>
              <small>{groupBotIds.length}/6 selected · at least 2 required</small>
            </div>
            <div className="bot-group-picker">
              {bots.map((bot) => (
                <label className="bot-group-picker-option" key={bot.id}>
                  <input type="checkbox" checked={groupBotIds.includes(bot.id)} onChange={() => toggleGroupBot(bot.id)} disabled={!groupBotIds.includes(bot.id) && groupBotIds.length >= 6} />
                  <span><b>{bot.name}</b><small>{bot.description || 'Independent Bot'}</small></span>
                  {primaryBotId === bot.id && <em>Primary</em>}
                </label>
              ))}
            </div>
            <label className="bot-form-field">
              <span>Group coordinator</span>
              <select value={groupCoordinatorId} onChange={(event) => setGroupCoordinatorId(event.target.value)}>
                {bots.filter((bot) => groupBotIds.includes(bot.id)).map((bot) => (
                  <option key={bot.id} value={bot.id}>{bot.name}{bot.id === primaryBotId ? ' · Primary' : ''}</option>
                ))}
              </select>
            </label>
            <p className="bot-group-create-hint">The coordinator leads the conversation. Mention other Bots by name, like @Research Bot, to delegate work to them.</p>
            {groupError && <p className="bot-modal-error" role="alert">{groupError}</p>}
            <div className="bot-modal-actions">
              <button type="button" className="bot-modal-cancel" onClick={() => setCreateGroupOpen(false)} disabled={groupSaving}>Cancel</button>
              <button type="submit" className="bot-modal-submit" disabled={groupSaving || groupBotIds.length < 2}>{groupSaving ? 'Creating…' : 'Create group'}</button>
            </div>
          </form>
        </div>
      )}
      {capabilitiesBot && (
        <BotCreationWizard
          initialBot={capabilitiesBot}
          onClose={() => setCapabilitiesBot(null)}
          onSubmit={async (value) => {
            await onUpdateBot(capabilitiesBot.id, { capabilities: value.capabilities })
          }}
        />
      )}
    </>
  )
}
