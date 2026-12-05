import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Send,
} from 'lucide-react'
import { useAuth } from '../context/auth-context'
import { useChat } from '../context/chat-context'
import {
  createConnection,
  fetchRequestMessages,
  fulfillBloodRequest,
  sendRequestMessage,
} from '../lib/api'
import { formatBloodGroup } from '../lib/constants'

function timeAgo(iso) {
  if (!iso) return 'Recently'
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime())
  const mins = Math.floor(diffMs / 60000)
  if (mins < 60) return `${Math.max(1, mins)} min ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} hr${hrs > 1 ? 's' : ''} ago`
  const days = Math.floor(hrs / 24)
  return `${days} day${days > 1 ? 's' : ''} ago`
}

export function CommunityActionModal({
  selectedItem,
  myActiveRequests = [],
  onClose,
  onRequestUpdated,
}) {
  const { session, profile } = useAuth()
  const { openChatWith } = useChat()

  const [messages, setMessages] = useState([])
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [messageText, setMessageText] = useState('')
  const [sendingMessage, setSendingMessage] = useState(false)
  const [fulfillingId, setFulfillingId] = useState('')

  const [connectionMessage, setConnectionMessage] = useState('')
  const [connectionBloodRequestId, setConnectionBloodRequestId] = useState('')
  const [sendingConnection, setSendingConnection] = useState(false)
  const [modalNotice, setModalNotice] = useState('')
  const [modalError, setModalError] = useState('')

  const requestIdForMessages =
    selectedItem?.kind === 'request' ? selectedItem.item?.id : null

  useEffect(() => {
    if (!requestIdForMessages || !session?.access_token) return
    let active = true
    Promise.resolve()
      .then(() => {
        if (active) {
          setLoadingMessages(true)
          setModalError('')
          setModalNotice('')
          setMessages([])
        }
        return fetchRequestMessages(requestIdForMessages, session.access_token)
      })
      .then((list) => {
        if (active) setMessages(list)
      })
      .catch((err) => {
        if (active) {
          setModalError(err instanceof Error ? err.message : 'Unable to load messages.')
        }
      })
      .finally(() => {
        if (active) setLoadingMessages(false)
      })

    return () => {
      active = false
    }
  }, [requestIdForMessages, session?.access_token])

  if (!selectedItem) return null

  async function handleSendRequestMessage(e) {
    e.preventDefault()
    if (!selectedItem?.item?.id || !messageText.trim()) return
    setSendingMessage(true)
    setModalError('')
    setModalNotice('')
    try {
      const sent = await sendRequestMessage(
        selectedItem.item.id,
        messageText.trim(),
        session?.access_token
      )
      setMessages((prev) => [...prev, sent])
      setMessageText('')
      setModalNotice('Message sent to the recipient.')
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to send message.')
    } finally {
      setSendingMessage(false)
    }
  }

  async function handleFulfillRequest(requestId) {
    setFulfillingId(requestId)
    setModalError('')
    setModalNotice('')
    try {
      const updated = await fulfillBloodRequest(requestId, session?.access_token)
      setModalNotice('Blood request marked as Fulfilled.')
      onRequestUpdated?.(updated)
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to fulfill blood request.')
    } finally {
      setFulfillingId('')
    }
  }

  async function handleSendConnection(e) {
    e.preventDefault()
    if (!selectedItem?.item?.id) return
    setSendingConnection(true)
    setModalError('')
    setModalNotice('')
    try {
      await createConnection(
        {
          donor_id: selectedItem.item.id,
          blood_request_id: connectionBloodRequestId || undefined,
          message: connectionMessage.trim() || undefined,
        },
        session?.access_token
      )
      setConnectionMessage('')
      setModalNotice('Connection request sent to this donor (valid for 48 hours).')
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to send connection request.')
    } finally {
      setSendingConnection(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/15 bg-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-red bg-red/15 font-display text-red">
              {formatBloodGroup(selectedItem.item.blood_group)}
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.08em] text-grey">
                {selectedItem.kind === 'blocked'
                  ? 'Donor Verification Required'
                  : selectedItem.kind === 'request'
                    ? `Blood Request · ${selectedItem.item.urgency}`
                    : 'Verified Donor'}
              </p>
              <h3 className="font-display text-lg">
                {selectedItem.kind === 'donor'
                  ? selectedItem.item.full_name
                  : selectedItem.item.patient_name}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/15 px-3 py-1 text-xs font-bold text-grey hover:border-red hover:text-white cursor-pointer"
          >
            Close
          </button>
        </div>

        {modalError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-red/40 bg-red/15 p-3 text-xs text-white">
            <AlertCircle className="size-4 shrink-0 text-red mt-0.5" />
            <span>{modalError}</span>
          </div>
        )}

        {modalNotice && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-400 mt-0.5" />
            <span>{modalNotice}</span>
          </div>
        )}

        <div className="mt-5 space-y-2 rounded-xl border border-white/[.08] bg-charcoal p-4 text-sm">
          {selectedItem.kind === 'blocked' ? (
            <>
              <p className="text-white/90 leading-relaxed">{selectedItem.reason}</p>
              <p className="text-xs text-grey pt-1">
                {selectedItem.item.hospital} · {selectedItem.item.karachi_area} ·{' '}
                {selectedItem.item.units_needed} unit{selectedItem.item.units_needed > 1 ? 's' : ''}
              </p>
            </>
          ) : selectedItem.kind === 'request' ? (
            <>
              <p className="text-grey">
                Hospital:{' '}
                <span className="text-white font-bold">
                  {selectedItem.item.hospital} ({selectedItem.item.karachi_area})
                </span>
              </p>
              <p className="text-grey">
                Units needed:{' '}
                <span className="text-white font-bold">{selectedItem.item.units_needed}</span>
              </p>
              <p className="text-grey">
                Status:{' '}
                <span className="text-white font-bold">{selectedItem.item.status}</span>
              </p>
              <p className="text-grey">
                Contact:{' '}
                <span className="text-white font-bold">{selectedItem.item.contact_phone}</span>
              </p>
              {selectedItem.item.notes && (
                <p className="text-grey">
                  Notes: <span className="text-white">{selectedItem.item.notes}</span>
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-grey">
                Area: <span className="text-white font-bold">{selectedItem.item.karachi_area}</span>
              </p>
              {selectedItem.item.hospital_nearby && (
                <p className="text-grey">
                  Nearby hospital:{' '}
                  <span className="text-white font-bold">{selectedItem.item.hospital_nearby}</span>
                </p>
              )}
              <p className="text-grey">
                Phone: <span className="text-white font-bold">{selectedItem.item.phone}</span>
              </p>
              <p className="text-grey">
                Status:{' '}
                <span className="text-white font-bold">
                  {selectedItem.item.on_cooldown
                    ? `Cooldown (${selectedItem.item.cooldown_days_remaining}d remaining)`
                    : 'Eligible to donate'}
                </span>
              </p>
            </>
          )}
        </div>

        {selectedItem.kind === 'request' && (
          <div className="mt-5 space-y-4">
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[.08em] text-grey">
                <MessageSquare className="size-3.5 text-red" />
                Request messages
              </p>
              {loadingMessages ? (
                <div className="flex items-center gap-2 text-xs text-grey py-2">
                  <Loader2 className="size-3.5 animate-spin text-red" />
                  Loading messages…
                </div>
              ) : messages.length === 0 ? (
                <p className="text-xs text-grey">No messages on this request yet.</p>
              ) : (
                <ul className="max-h-40 space-y-2 overflow-y-auto">
                  {messages.map((m) => (
                    <li
                      key={m.id}
                      className="rounded-lg border border-white/[.08] bg-charcoal px-3 py-2 text-xs"
                    >
                      <p className="text-white">{m.content}</p>
                      <p className="mt-1 text-[11px] text-grey">
                        {m.sender_id === profile?.id ? 'You' : 'Participant'} · {timeAgo(m.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {profile?.id !== selectedItem.item.user_id &&
              selectedItem.item.status === 'Active' && (
                <form onSubmit={handleSendRequestMessage} className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Message the recipient (e.g. I can donate today)…"
                    className="flex-1 rounded-xl border border-white/15 bg-charcoal px-3.5 py-2.5 text-xs text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingMessage}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red px-4 py-2.5 text-xs font-bold text-white hover:bg-red-dark disabled:opacity-50 cursor-pointer"
                  >
                    {sendingMessage ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Send className="size-3.5" />
                    )}
                    Send
                  </button>
                </form>
              )}
          </div>
        )}

        {selectedItem.kind === 'donor' && profile?.id !== selectedItem.item.id && (
          <form onSubmit={handleSendConnection} className="mt-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-[.08em] text-grey">
              Send connection request
            </p>
            {myActiveRequests.length > 0 && (
              <select
                value={connectionBloodRequestId}
                onChange={(e) => setConnectionBloodRequestId(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-charcoal px-3.5 py-2.5 text-xs text-white focus:border-red focus:outline-none"
              >
                <option value="">Optional: link one of your blood requests</option>
                {myActiveRequests.map((req) => (
                  <option key={req.id} value={req.id}>
                    {req.patient_name} ({formatBloodGroup(req.blood_group)}) · {req.hospital}
                  </option>
                ))}
              </select>
            )}
            <textarea
              rows={2}
              value={connectionMessage}
              onChange={(e) => setConnectionMessage(e.target.value)}
              placeholder="Optional message for the donor (hospital, timing, units needed)…"
              className="w-full rounded-xl border border-white/15 bg-charcoal px-3.5 py-2.5 text-xs text-white placeholder:text-grey/50 focus:border-red focus:outline-none"
            />
            <button
              type="submit"
              disabled={sendingConnection}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-red px-5 py-2.5 text-xs font-bold text-white hover:bg-red-dark disabled:opacity-50 cursor-pointer"
            >
              {sendingConnection ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Sending connection…
                </>
              ) : (
                'Send connection request'
              )}
            </button>
          </form>
        )}

        <div className="mt-6 flex flex-wrap gap-3 justify-end">
          {selectedItem.kind === 'donor' && profile?.id !== selectedItem.item.id && (
            <button
              type="button"
              onClick={() => {
                const d = selectedItem.item
                onClose()
                openChatWith({
                  id: d.id,
                  full_name: d.full_name,
                  role: 'donor',
                  blood_group: d.blood_group,
                  karachi_area: d.karachi_area,
                  hospital_nearby: d.hospital_nearby,
                  is_verified: true,
                })
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-red/40 bg-red/15 px-4 py-2 text-sm font-bold text-white transition hover:bg-red/25 cursor-pointer"
            >
              <MessageSquare className="size-4 text-red" />
              Chat now
            </button>
          )}

          {selectedItem.kind === 'request' && profile?.id !== selectedItem.item.user_id && (
            <button
              type="button"
              onClick={() => {
                const r = selectedItem.item
                onClose()
                openChatWith({
                  id: r.user_id,
                  full_name: `${r.patient_name} (Requester)`,
                  role: 'user',
                  blood_group: r.blood_group,
                  karachi_area: r.karachi_area,
                  hospital_nearby: r.hospital,
                })
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-red/40 bg-red/15 px-4 py-2 text-sm font-bold text-white transition hover:bg-red/25 cursor-pointer"
            >
              <MessageSquare className="size-4 text-red" />
              Open live chat
            </button>
          )}

          {selectedItem.kind === 'blocked' && profile?.role === 'user' ? (
            <Link
              to="/donor/apply"
              className="inline-flex items-center rounded-full bg-red px-5 py-2 text-sm font-bold text-white transition hover:bg-red-dark"
            >
              Apply as donor
            </Link>
          ) : selectedItem.kind === 'request' &&
            (profile?.id === selectedItem.item.user_id || profile?.role === 'admin') &&
            selectedItem.item.status === 'Active' ? (
            <button
              type="button"
              disabled={fulfillingId === selectedItem.item.id}
              onClick={() => handleFulfillRequest(selectedItem.item.id)}
              className="inline-flex items-center gap-1.5 rounded-full bg-red px-5 py-2 text-sm font-bold text-white transition hover:bg-red-dark disabled:opacity-50 cursor-pointer"
            >
              {fulfillingId === selectedItem.item.id ? 'Updating…' : 'Mark as fulfilled'}
            </button>
          ) : (
            <Link
              to={profile?.role === 'admin' ? '/admin' : '/profile'}
              className="inline-flex items-center rounded-full border border-white/15 px-4 py-2 text-sm font-bold transition hover:border-red"
            >
              {profile?.role === 'admin' ? 'Open admin dashboard' : 'View my profile'}
            </Link>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center rounded-full border border-white/15 px-5 py-2 text-sm font-bold transition hover:border-red cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
