import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  Loader2,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Users,
} from 'lucide-react'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/auth-context'
import { useChat } from '../context/chat-context'
import { formatBloodGroup } from '../lib/constants'

function formatMessageTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d)
}

function formatRelative(iso) {
  if (!iso) return ''
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime())
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}

export default function ChatPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { profile } = useAuth()
  const {
    conversations,
    contacts,
    threads,
    peersById,
    onlineIds,
    typingByPeer,
    unreadByPeer,
    loadingInbox,
    inboxError,
    realtimeStatus,
    setActivePagePeerId,
    refreshInbox,
    loadThread,
    clearUnreadForPeer,
    sendMessage,
    notifyTyping,
  } = useChat()

  const initialPeer = searchParams.get('peer') || ''
  const [selectedPeerId, setSelectedPeerId] = useState(initialPeer)
  const [sidebarTab, setSidebarTab] = useState('chats')
  const [searchQuery, setSearchQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [threadError, setThreadError] = useState('')
  const [loadingThread, setLoadingThread] = useState(false)

  const messagesEndRef = useRef(null)
  const typingTimeoutRef = useRef(null)

  const activePeerId = selectedPeerId || conversations[0]?.peer?.id || ''

  useEffect(() => {
    setActivePagePeerId(activePeerId)
    if (activePeerId) {
      clearUnreadForPeer(activePeerId)
    }
    return () => setActivePagePeerId('')
  }, [activePeerId, clearUnreadForPeer, setActivePagePeerId])

  useEffect(() => {
    if (!activePeerId) return
    let active = true
    Promise.resolve()
      .then(() => {
        if (active) {
          setLoadingThread(true)
          setThreadError('')
        }
        return loadThread(activePeerId)
      })
      .catch((err) => {
        if (active) {
          setThreadError(err instanceof Error ? err.message : 'Unable to load conversation.')
        }
      })
      .finally(() => {
        if (active) setLoadingThread(false)
      })
    return () => {
      active = false
    }
  }, [activePeerId, loadThread])

  const activeMessages = threads[activePeerId] || []
  const isPeerTyping = Boolean(typingByPeer[activePeerId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeMessages.length, isPeerTyping, activePeerId])

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    }
  }, [])

  function selectPeer(peerId) {
    setSelectedPeerId(peerId)
    setSearchParams(peerId ? { peer: peerId } : {})
    clearUnreadForPeer(peerId)
  }

  function handleDraftChange(value) {
    setDraft(value)
    if (!activePeerId) return
    notifyTyping(activePeerId, Boolean(value.trim()))
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    if (value.trim()) {
      typingTimeoutRef.current = setTimeout(() => {
        notifyTyping(activePeerId, false)
      }, 2200)
    }
  }

  async function handleSend(e) {
    e.preventDefault()
    if (!activePeerId || !draft.trim() || sending) return
    setSending(true)
    setThreadError('')
    try {
      await sendMessage({ receiverId: activePeerId, content: draft })
      setDraft('')
      notifyTyping(activePeerId, false)
    } catch (err) {
      setThreadError(err instanceof Error ? err.message : 'Unable to send message.')
    } finally {
      setSending(false)
    }
  }

  const activePeer =
    peersById[activePeerId] ||
    conversations.find((c) => c.peer?.id === activePeerId)?.peer ||
    contacts.find((c) => c.id === activePeerId) ||
    (activePeerId ? { id: activePeerId, full_name: 'BloodBridge Member' } : null)

  const q = searchQuery.trim().toLowerCase()
  const filteredConversations = conversations.filter((c) => {
    if (!q) return true
    return [c.peer?.full_name, c.peer?.karachi_area, c.peer?.blood_group, c.lastMessage?.content]
      .filter(Boolean)
      .some((v) => v.toLowerCase().includes(q))
  })

  const filteredContacts = contacts.filter((c) => {
    if (!q) return true
    return [c.full_name, c.karachi_area, c.blood_group, c.hospital_nearby]
      .filter(Boolean)
      .some((v) => v.toLowerCase().includes(q))
  })

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <div className="max-w-[1200px] w-full mx-auto px-6">
        <Navbar />
      </div>

      <main className="max-w-[1200px] w-full mx-auto px-6 pb-8 flex-1 flex flex-col">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.08em] text-red flex items-center gap-2">
              <span
                className={`size-2 rounded-full ${
                  realtimeStatus === 'connected' ? 'bg-emerald-400' : 'bg-grey'
                }`}
              />
              Supabase Realtime · {realtimeStatus === 'connected' ? 'Live' : 'Connecting'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl">Messenger</h1>
          </div>
          <button
            type="button"
            onClick={refreshInbox}
            disabled={loadingInbox}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-card px-4 py-2 text-xs font-bold text-white transition hover:border-red disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loadingInbox ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {inboxError && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red/40 bg-red/15 p-3.5 text-sm text-white">
            <AlertCircle className="size-4 shrink-0 text-red mt-0.5" />
            <span>{inboxError}</span>
          </div>
        )}

        <div className="grid flex-1 min-h-[540px] max-h-[calc(100vh-200px)] overflow-hidden rounded-2xl border border-white/15 bg-card lg:grid-cols-[340px_1fr]">
          {/* Left Facebook-style Conversations & People Sidebar */}
          <aside className="flex flex-col border-b border-white/10 lg:border-b-0 lg:border-r bg-charcoal min-h-0">
            <div className="p-4 space-y-3 border-b border-white/[.08]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-grey" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chats or people…"
                  className="w-full rounded-full border border-white/15 bg-black pl-10 pr-4 py-2 text-sm text-white placeholder:text-grey focus:border-red focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-full bg-black p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setSidebarTab('chats')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 transition cursor-pointer ${
                    sidebarTab === 'chats' ? 'bg-red text-white' : 'text-grey hover:text-white'
                  }`}
                >
                  <MessageCircle className="size-3.5" />
                  Chats ({conversations.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarTab('people')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 transition cursor-pointer ${
                    sidebarTab === 'people' ? 'bg-red text-white' : 'text-grey hover:text-white'
                  }`}
                >
                  <Users className="size-3.5" />
                  People ({contacts.length})
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-white/[.06]">
              {sidebarTab === 'chats' ? (
                filteredConversations.length === 0 ? (
                  <div className="p-6 text-center space-y-3">
                    <p className="text-sm font-bold">No conversations yet</p>
                    <p className="text-xs text-grey">
                      Switch to the People tab to start messaging any donor or requester in Karachi.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSidebarTab('people')}
                      className="rounded-full bg-red px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      Browse people
                    </button>
                  </div>
                ) : (
                  filteredConversations.map(({ peer, lastMessage }) => {
                    const selected = peer.id === activePeerId
                    const isOnline = onlineIds.has(peer.id)
                    const unread = unreadByPeer[peer.id] || 0
                    const isTyping = Boolean(typingByPeer[peer.id])

                    return (
                      <button
                        key={peer.id}
                        type="button"
                        onClick={() => selectPeer(peer.id)}
                        className={`flex w-full items-center gap-3 px-4 py-3 text-left transition cursor-pointer ${
                          selected ? 'bg-red/15 border-l-2 border-red' : 'hover:bg-card'
                        }`}
                      >
                        <div className="relative grid size-11 shrink-0 place-items-center rounded-full border border-red/35 bg-black font-display text-xs text-red">
                          {peer.blood_group
                            ? formatBloodGroup(peer.blood_group)
                            : (peer.full_name?.[0] || 'B')}
                          {isOnline && (
                            <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-charcoal bg-emerald-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-bold text-white">
                              {peer.full_name}
                            </p>
                            <span className="shrink-0 text-[11px] text-grey">
                              {formatRelative(lastMessage?.created_at)}
                            </span>
                          </div>
                          <p
                            className={`truncate text-xs ${
                              isTyping
                                ? 'text-emerald-300 italic'
                                : unread > 0
                                  ? 'text-white font-bold'
                                  : 'text-grey'
                            }`}
                          >
                            {isTyping
                              ? 'Typing…'
                              : lastMessage?.sender_id === profile?.id
                                ? `You: ${lastMessage?.content}`
                                : lastMessage?.content}
                          </p>
                        </div>
                        {unread > 0 && (
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-red text-[11px] font-bold text-white">
                            {unread}
                          </span>
                        )}
                      </button>
                    )
                  })
                )
              ) : filteredContacts.length === 0 ? (
                <p className="p-6 text-center text-sm text-grey">No matching people found.</p>
              ) : (
                filteredContacts.map((person) => {
                  const selected = person.id === activePeerId
                  const isOnline = onlineIds.has(person.id)
                  return (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => selectPeer(person.id)}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition cursor-pointer ${
                        selected ? 'bg-red/15 border-l-2 border-red' : 'hover:bg-card'
                      }`}
                    >
                      <div className="relative grid size-11 shrink-0 place-items-center rounded-full border border-white/15 bg-black font-display text-xs text-red">
                        {person.blood_group
                          ? formatBloodGroup(person.blood_group)
                          : (person.full_name?.[0] || 'B')}
                        {isOnline && (
                          <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-charcoal bg-emerald-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-white">{person.full_name}</p>
                        <p className="truncate text-xs text-grey">
                          {person.karachi_area || 'Karachi'} ·{' '}
                          {person.role === 'donor' && person.is_verified
                            ? 'Verified Donor'
                            : 'Member'}
                        </p>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </aside>

          {/* Right Facebook-style Chat Thread */}
          <section className="flex flex-col min-h-0 bg-black/50">
            {!activePeer ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <MessageCircle className="size-10 text-red mb-3" />
                <h2 className="font-display text-xl">Select a conversation</h2>
                <p className="mt-1 max-w-sm text-sm text-grey">
                  Pick an existing chat on the left or open the People tab to message any BloodBridge donor or requester in real time.
                </p>
              </div>
            ) : (
              <>
                <header className="flex items-center justify-between gap-4 border-b border-white/10 bg-charcoal px-5 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative grid size-10 shrink-0 place-items-center rounded-full border border-red/40 bg-black font-display text-xs text-red">
                      {activePeer.blood_group
                        ? formatBloodGroup(activePeer.blood_group)
                        : (activePeer.full_name?.[0] || 'B')}
                      {onlineIds.has(activePeer.id) && (
                        <span className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-charcoal bg-emerald-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-base">{activePeer.full_name}</h2>
                      <p className="text-xs text-grey truncate">
                        {isPeerTyping
                          ? 'Typing…'
                          : onlineIds.has(activePeer.id)
                            ? 'Active now'
                            : activePeer.karachi_area
                              ? `${activePeer.karachi_area}${activePeer.hospital_nearby ? ` · ${activePeer.hospital_nearby}` : ''}`
                              : 'BloodBridge Member'}
                      </p>
                    </div>
                  </div>

                  {activePeer.role === 'donor' && activePeer.is_verified && (
                    <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-950/60 px-3 py-1 text-[11px] font-bold uppercase tracking-[.06em] text-emerald-200">
                      Verified Donor
                    </span>
                  )}
                </header>

                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  {loadingThread && activeMessages.length === 0 ? (
                    <div className="flex h-full items-center justify-center gap-2 text-sm text-grey">
                      <Loader2 className="size-4 animate-spin text-red" />
                      Loading messages…
                    </div>
                  ) : activeMessages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-center text-grey">
                      <p className="text-sm font-bold text-white">
                        Start chatting with {activePeer.full_name}
                      </p>
                      <p className="mt-1 text-xs">
                        Messages are delivered live via Supabase Realtime.
                      </p>
                    </div>
                  ) : (
                    activeMessages.map((msg) => {
                      const mine = msg.sender_id === profile?.id
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed break-words ${
                              mine
                                ? 'bg-red text-white rounded-br-sm shadow-[0_0_20px_rgba(229,9,47,.18)]'
                                : 'bg-card border border-white/10 text-white rounded-bl-sm'
                            }`}
                          >
                            {msg.content}
                          </div>
                          <span className="mt-1 px-1 text-[11px] text-grey">
                            {formatMessageTime(msg.created_at)}
                          </span>
                        </div>
                      )
                    })
                  )}

                  {isPeerTyping && (
                    <div className="flex items-start">
                      <div className="rounded-2xl rounded-bl-sm border border-white/10 bg-card px-4 py-2 text-xs italic text-grey">
                        {activePeer.full_name} is typing…
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {threadError && (
                  <div className="border-t border-red/30 bg-red/15 px-5 py-2 text-xs text-white">
                    {threadError}
                  </div>
                )}

                <form
                  onSubmit={handleSend}
                  className="flex items-center gap-3 border-t border-white/10 bg-charcoal px-4 py-3"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => handleDraftChange(e.target.value)}
                    placeholder={`Message ${activePeer.full_name}…`}
                    className="flex-1 rounded-full border border-white/15 bg-black px-4 py-2.5 text-sm text-white placeholder:text-grey focus:border-red focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-red px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-dark disabled:opacity-40 cursor-pointer"
                  >
                    {sending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-4" />
                    )}
                    Send
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
