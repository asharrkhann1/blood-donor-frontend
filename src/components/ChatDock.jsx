import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Maximize2,
  MessageCircle,
  Minus,
  Search,
  Send,
  X,
} from 'lucide-react'
import { useAuth } from '../context/auth-context'
import { useChat } from '../context/chat-context'
import { formatBloodGroup } from '../lib/constants'

function formatTimeShort(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(d)
}

function PopupChatWindow({ popup }) {
  const { profile } = useAuth()
  const {
    peersById,
    threads,
    onlineIds,
    typingByPeer,
    closePopup,
    togglePopupMinimize,
    sendMessage,
    notifyTyping,
    clearUnreadForPeer,
  } = useChat()

  const peer = peersById[popup.peerId] || { id: popup.peerId, full_name: 'BloodBridge Member' }
  const messages = threads[popup.peerId] || []
  const isOnline = onlineIds.has(popup.peerId)
  const isTyping = Boolean(typingByPeer[popup.peerId])

  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const listRef = useRef(null)
  const typingTimeoutRef = useRef(null)

  useEffect(() => {
    if (!popup.minimized && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages.length, isTyping, popup.minimized])

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    }
  }, [])

  function handleDraftChange(val) {
    setDraft(val)
    notifyTyping(popup.peerId, Boolean(val.trim()))
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    if (val.trim()) {
      typingTimeoutRef.current = setTimeout(() => {
        notifyTyping(popup.peerId, false)
      }, 2200)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!draft.trim() || sending) return
    setSending(true)
    setSendError('')
    try {
      await sendMessage({ receiverId: popup.peerId, content: draft })
      setDraft('')
      notifyTyping(popup.peerId, false)
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Unable to send message.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div
      onClick={() => clearUnreadForPeer(popup.peerId)}
      className="w-[310px] sm:w-[328px] overflow-hidden rounded-t-2xl border border-white/15 bg-card shadow-2xl flex flex-col"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-charcoal px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => togglePopupMinimize(popup.peerId)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
        >
          <div className="relative grid size-8 shrink-0 place-items-center rounded-full border border-red/40 bg-card font-display text-[11px] text-red">
            {peer.blood_group ? formatBloodGroup(peer.blood_group) : (peer.full_name?.[0] || 'B')}
            {isOnline && (
              <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-charcoal bg-emerald-400" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">{peer.full_name}</p>
            <p className="text-[10px] text-grey">
              {isTyping ? 'Typing…' : isOnline ? 'Active now' : peer.karachi_area || 'Offline'}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1">
          <Link
            to={`/messages?peer=${encodeURIComponent(popup.peerId)}`}
            title="Open in full Messenger"
            className="rounded-md p-1 text-grey hover:bg-white/10 hover:text-white"
          >
            <Maximize2 className="size-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => togglePopupMinimize(popup.peerId)}
            aria-label="Minimize chat"
            className="rounded-md p-1 text-grey hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Minus className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => closePopup(popup.peerId)}
            aria-label="Close chat"
            className="rounded-md p-1 text-grey hover:bg-white/10 hover:text-red cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>

      {!popup.minimized && (
        <>
          <div
            ref={listRef}
            className="h-[270px] overflow-y-auto space-y-2 bg-black/40 p-3 text-xs"
          >
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-grey px-4">
                <MessageCircle className="size-6 text-red/70 mb-2" />
                <p className="font-bold text-white/90">Say hello to {peer.full_name}</p>
                <p className="mt-1 text-[11px]">
                  Messages appear in real time via Supabase.
                </p>
              </div>
            ) : (
              messages.map((m) => {
                const mine = m.sender_id === profile?.id
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-3 py-2 leading-relaxed break-words ${
                        mine
                          ? 'bg-red text-white rounded-br-sm'
                          : 'bg-charcoal border border-white/10 text-white rounded-bl-sm'
                      }`}
                    >
                      {m.content}
                    </div>
                    <span className="mt-0.5 px-1 text-[10px] text-grey">
                      {formatTimeShort(m.created_at)}
                    </span>
                  </div>
                )
              })
            )}

            {isTyping && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm border border-white/10 bg-charcoal px-3 py-2 text-[11px] italic text-grey">
                  {peer.full_name} is typing…
                </div>
              </div>
            )}
          </div>

          {sendError && (
            <p className="bg-red/20 px-3 py-1 text-[11px] text-red-200">{sendError}</p>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-white/10 bg-charcoal p-2.5"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => handleDraftChange(e.target.value)}
              placeholder="Aa"
              className="flex-1 rounded-full border border-white/15 bg-black px-3.5 py-1.5 text-xs text-white placeholder:text-grey focus:border-red focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Send message"
              className="grid size-8 shrink-0 place-items-center rounded-full bg-red text-white transition hover:bg-red-dark disabled:opacity-40 cursor-pointer"
            >
              <Send className="size-3.5" />
            </button>
          </form>
        </>
      )}
    </div>
  )
}

export default function ChatDock() {
  const location = useLocation()
  const {
    canChat,
    conversations,
    contacts,
    onlineIds,
    unreadByPeer,
    totalUnread,
    realtimeStatus,
    isDrawerOpen,
    setIsDrawerOpen,
    openPopups,
    openChatWith,
    refreshInbox,
  } = useChat()

  const [query, setQuery] = useState('')
  const [tab, setTab] = useState('chats')

  if (!canChat || location.pathname.startsWith('/messages')) {
    return null
  }

  const q = query.trim().toLowerCase()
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
    <div className="fixed bottom-0 right-4 z-40 flex items-end gap-3">
      {openPopups.map((popup) => (
        <PopupChatWindow key={popup.peerId} popup={popup} />
      ))}

      <div className="relative flex flex-col items-end">
        {isDrawerOpen && (
          <div className="mb-2 w-[310px] sm:w-[340px] overflow-hidden rounded-2xl border border-white/15 bg-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 bg-charcoal px-4 py-3">
              <div>
                <p className="font-display text-sm">Messenger</p>
                <p className="text-[11px] text-grey flex items-center gap-1.5">
                  <span
                    className={`size-1.5 rounded-full ${
                      realtimeStatus === 'connected' ? 'bg-emerald-400' : 'bg-grey'
                    }`}
                  />
                  {realtimeStatus === 'connected' ? 'Realtime active' : 'Connecting…'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to="/messages"
                  onClick={() => setIsDrawerOpen(false)}
                  className="rounded-full border border-white/15 px-2.5 py-1 text-[11px] font-bold text-white hover:border-red"
                >
                  Open full
                </Link>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  aria-label="Close Messenger drawer"
                  className="rounded-md p-1 text-grey hover:text-white cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="p-3 space-y-2.5 border-b border-white/[.08]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-grey" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Messenger…"
                  className="w-full rounded-full border border-white/15 bg-black pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-grey focus:border-red focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-full bg-black p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setTab('chats')}
                  className={`rounded-full py-1 transition cursor-pointer ${
                    tab === 'chats' ? 'bg-red text-white' : 'text-grey hover:text-white'
                  }`}
                >
                  Chats ({conversations.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('people')
                    refreshInbox()
                  }}
                  className={`rounded-full py-1 transition cursor-pointer ${
                    tab === 'people' ? 'bg-red text-white' : 'text-grey hover:text-white'
                  }`}
                >
                  People ({contacts.length})
                </button>
              </div>
            </div>

            <div className="max-h-[320px] overflow-y-auto divide-y divide-white/[.06]">
              {tab === 'chats' ? (
                filteredConversations.length === 0 ? (
                  <div className="p-5 text-center text-xs text-grey space-y-2">
                    <p>No conversations yet.</p>
                    <button
                      type="button"
                      onClick={() => setTab('people')}
                      className="rounded-full bg-red px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Find someone to message
                    </button>
                  </div>
                ) : (
                  filteredConversations.map(({ peer, lastMessage }) => {
                    const online = onlineIds.has(peer.id)
                    const unread = unreadByPeer[peer.id] || 0
                    return (
                      <button
                        key={peer.id}
                        type="button"
                        onClick={() => openChatWith(peer)}
                        className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-charcoal transition cursor-pointer"
                      >
                        <div className="relative grid size-9 shrink-0 place-items-center rounded-full border border-red/35 bg-black font-display text-xs text-red">
                          {peer.blood_group ? formatBloodGroup(peer.blood_group) : (peer.full_name?.[0] || 'B')}
                          {online && (
                            <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card bg-emerald-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-bold text-white">{peer.full_name}</p>
                            <span className="text-[10px] text-grey shrink-0">
                              {formatTimeShort(lastMessage?.created_at)}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-grey">
                            {lastMessage?.content}
                          </p>
                        </div>
                        {unread > 0 && (
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-red text-[10px] font-bold text-white">
                            {unread}
                          </span>
                        )}
                      </button>
                    )
                  })
                )
              ) : filteredContacts.length === 0 ? (
                <p className="p-5 text-center text-xs text-grey">No matching people found.</p>
              ) : (
                filteredContacts.map((person) => {
                  const online = onlineIds.has(person.id)
                  return (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => openChatWith(person)}
                      className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-charcoal transition cursor-pointer"
                    >
                      <div className="relative grid size-9 shrink-0 place-items-center rounded-full border border-white/15 bg-black font-display text-xs text-red">
                        {person.blood_group ? formatBloodGroup(person.blood_group) : (person.full_name?.[0] || 'B')}
                        {online && (
                          <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card bg-emerald-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-white">{person.full_name}</p>
                        <p className="truncate text-[11px] text-grey">
                          {person.karachi_area || 'Karachi'} ·{' '}
                          {person.role === 'donor' && person.is_verified ? 'Verified Donor' : 'Member'}
                        </p>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setIsDrawerOpen((v) => !v)
            refreshInbox()
          }}
          className="inline-flex items-center gap-2 rounded-t-2xl border border-b-0 border-white/15 bg-card px-4 py-2.5 text-xs font-bold text-white shadow-2xl transition hover:border-red cursor-pointer"
        >
          <span
            className={`size-2 rounded-full ${
              realtimeStatus === 'connected' ? 'bg-emerald-400' : 'bg-grey'
            }`}
          />
          <MessageCircle className="size-4 text-red" />
          <span>Messages</span>
          {totalUnread > 0 && (
            <span className="rounded-full bg-red px-1.5 py-0.5 text-[10px] font-bold text-white">
              {totalUnread}
            </span>
          )}
        </button>
      </div>
    </div>
  )
}
