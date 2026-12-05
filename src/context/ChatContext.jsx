import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from './auth-context'
import { ChatContext } from './chat-context'
import {
  fetchChatContacts,
  fetchChatConversations,
  fetchChatThread,
  sendChatMessage,
} from '../lib/api'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

export function ChatProvider({ children }) {
  const { session, user, profile, isOnboarded } = useAuth()

  const [conversations, setConversations] = useState([])
  const [contacts, setContacts] = useState([])
  const [threads, setThreads] = useState({})
  const [peersById, setPeersById] = useState({})
  const [onlineIds, setOnlineIds] = useState(() => new Set())
  const [typingByPeer, setTypingByPeer] = useState({})
  const [unreadByPeer, setUnreadByPeer] = useState({})
  const [loadingInbox, setLoadingInbox] = useState(false)
  const [inboxError, setInboxError] = useState('')
  const [realtimeStatus, setRealtimeStatus] = useState('disconnected')

  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [openPopups, setOpenPopups] = useState([])
  const [activePagePeerId, setActivePagePeerId] = useState('')

  const channelRef = useRef(null)
  const typingTimersRef = useRef({})
  const activePeerIdsRef = useRef(new Set())

  const profileId = profile?.id || ''
  const accessToken = session?.access_token || ''
  const canChat = Boolean(user && isOnboarded && profileId && accessToken)

  useEffect(() => {
    const active = new Set()
    if (activePagePeerId) active.add(activePagePeerId)
    for (const p of openPopups) {
      if (!p.minimized) active.add(p.peerId)
    }
    activePeerIdsRef.current = active
  }, [activePagePeerId, openPopups])

  const upsertPeerInfo = useCallback((peer) => {
    if (!peer?.id) return
    setPeersById((prev) => ({
      ...prev,
      [peer.id]: {
        ...(prev[peer.id] || {}),
        ...peer,
      },
    }))
  }, [])

  const applyIncomingMessage = useCallback(
    (msg) => {
      if (!msg?.id || !profileId) return
      const isMine = msg.sender_id === profileId
      const peerId = isMine ? msg.receiver_id : msg.sender_id
      if (!peerId || peerId === profileId) return

      setThreads((prev) => {
        const current = prev[peerId] || []
        if (current.some((m) => m.id === msg.id)) return prev
        const next = [...current, msg].sort(
          (a, b) => new Date(a.created_at) - new Date(b.created_at)
        )
        return { ...prev, [peerId]: next }
      })

      setConversations((prev) => {
        const existing = prev.find((c) => c.peer?.id === peerId)
        if (existing) {
          const updated = {
            ...existing,
            lastMessage: msg,
            messageCount: (existing.messageCount || 0) + 1,
          }
          return [updated, ...prev.filter((c) => c.peer?.id !== peerId)]
        }

        const fallbackName = isMine
          ? msg.receiver_name || 'BloodBridge Member'
          : msg.sender_name || 'BloodBridge Member'

        const createdConv = {
          peer: {
            id: peerId,
            full_name: fallbackName,
            role: 'user',
          },
          lastMessage: msg,
          messageCount: 1,
        }
        return [createdConv, ...prev]
      })

      if (!isMine && !activePeerIdsRef.current.has(peerId)) {
        setUnreadByPeer((prev) => ({
          ...prev,
          [peerId]: (prev[peerId] || 0) + 1,
        }))
      }

      if (!isMine) {
        setTypingByPeer((prev) => {
          if (!prev[peerId]) return prev
          const next = { ...prev }
          delete next[peerId]
          return next
        })
      }
    },
    [profileId]
  )

  const handleTypingEvent = useCallback(
    (payload) => {
      if (!payload || payload.receiver_id !== profileId) return
      const peerId = payload.sender_id
      if (!peerId) return

      if (typingTimersRef.current[peerId]) {
        clearTimeout(typingTimersRef.current[peerId])
      }

      if (!payload.is_typing) {
        setTypingByPeer((prev) => {
          if (!prev[peerId]) return prev
          const next = { ...prev }
          delete next[peerId]
          return next
        })
        return
      }

      setTypingByPeer((prev) => ({ ...prev, [peerId]: true }))
      typingTimersRef.current[peerId] = setTimeout(() => {
        setTypingByPeer((prev) => {
          const next = { ...prev }
          delete next[peerId]
          return next
        })
      }, 3200)
    },
    [profileId]
  )

  const refreshInbox = useCallback(async () => {
    if (!canChat) return
    setLoadingInbox(true)
    setInboxError('')
    try {
      const [convList, contactList] = await Promise.all([
        fetchChatConversations(accessToken),
        fetchChatContacts(accessToken),
      ])
      setConversations(convList)
      setContacts(contactList)
      for (const c of contactList) upsertPeerInfo(c)
      for (const conv of convList) upsertPeerInfo(conv.peer)
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Unable to load chats.')
    } finally {
      setLoadingInbox(false)
    }
  }, [accessToken, canChat, upsertPeerInfo])

  // Initial load when user logs in
  useEffect(() => {
    if (!canChat) return
    let active = true
    Promise.all([fetchChatConversations(accessToken), fetchChatContacts(accessToken)])
      .then(([convList, contactList]) => {
        if (!active) return
        setConversations(convList)
        setContacts(contactList)
        setInboxError('')
        for (const c of contactList) upsertPeerInfo(c)
        for (const conv of convList) upsertPeerInfo(conv.peer)
      })
      .catch((err) => {
        if (active) {
          setInboxError(err instanceof Error ? err.message : 'Unable to load chats.')
        }
      })
    return () => {
      active = false
    }
  }, [accessToken, canChat, upsertPeerInfo])

  // Supabase Realtime direct subscription (postgres_changes + broadcast + presence)
  useEffect(() => {
    if (!canChat || !isSupabaseConfigured || !supabase) {
      return
    }

    const timers = typingTimersRef.current
    const channel = supabase.channel('bloodbridge-messenger', {
      config: {
        presence: { key: profileId },
        broadcast: { self: false },
      },
    })

    channel
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${profileId}`,
        },
        (payload) => {
          if (payload?.new) applyIncomingMessage(payload.new)
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `sender_id=eq.${profileId}`,
        },
        (payload) => {
          if (payload?.new) applyIncomingMessage(payload.new)
        }
      )
      .on('broadcast', { event: 'chat-message' }, ({ payload }) => {
        if (!payload) return
        if (payload.sender_id === profileId || payload.receiver_id === profileId) {
          applyIncomingMessage(payload)
        }
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        handleTypingEvent(payload)
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState()
        const nextOnline = new Set(Object.keys(state))
        setOnlineIds(nextOnline)
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('connected')
          await channel.track({
            profile_id: profileId,
            full_name: profile?.full_name || 'Member',
            online_at: new Date().toISOString(),
          })
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setRealtimeStatus('error')
        } else if (status === 'CLOSED') {
          setRealtimeStatus('disconnected')
        }
      })

    channelRef.current = channel

    return () => {
      Object.values(timers).forEach((t) => clearTimeout(t))
      channelRef.current = null
      setRealtimeStatus('disconnected')
      supabase.removeChannel(channel)
    }
  }, [applyIncomingMessage, canChat, handleTypingEvent, profile?.full_name, profileId])

  const loadThread = useCallback(
    async (peerId) => {
      if (!canChat || !peerId) return []
      const { peer, messages } = await fetchChatThread(peerId, accessToken)
      if (peer) upsertPeerInfo(peer)
      setThreads((prev) => ({
        ...prev,
        [peerId]: messages,
      }))
      setUnreadByPeer((prev) => {
        if (!prev[peerId]) return prev
        const next = { ...prev }
        delete next[peerId]
        return next
      })
      return messages
    },
    [accessToken, canChat, upsertPeerInfo]
  )

  const clearUnreadForPeer = useCallback((peerId) => {
    setUnreadByPeer((prev) => {
      if (!prev[peerId]) return prev
      const next = { ...prev }
      delete next[peerId]
      return next
    })
  }, [])

  const openChatWith = useCallback(
    (peerOrId, { openPopup = true } = {}) => {
      const peer = typeof peerOrId === 'string' ? { id: peerOrId } : peerOrId
      if (!peer?.id || peer.id === profileId) return
      upsertPeerInfo(peer)
      clearUnreadForPeer(peer.id)
      loadThread(peer.id).catch(() => {})

      if (openPopup) {
        setIsDrawerOpen(false)
        setOpenPopups((prev) => {
          const exists = prev.find((p) => p.peerId === peer.id)
          if (exists) {
            return prev.map((p) => (p.peerId === peer.id ? { ...p, minimized: false } : p))
          }
          const trimmed = prev.length >= 2 ? prev.slice(1) : prev
          return [...trimmed, { peerId: peer.id, minimized: false }]
        })
      }
    },
    [clearUnreadForPeer, loadThread, profileId, upsertPeerInfo]
  )

  const closePopup = useCallback((peerId) => {
    setOpenPopups((prev) => prev.filter((p) => p.peerId !== peerId))
  }, [])

  const togglePopupMinimize = useCallback((peerId) => {
    setOpenPopups((prev) =>
      prev.map((p) => (p.peerId === peerId ? { ...p, minimized: !p.minimized } : p))
    )
  }, [])

  const sendMessage = useCallback(
    async ({ receiverId, content, bloodRequestId, connectionRequestId }) => {
      if (!canChat) {
        throw new Error('Please sign in and complete onboarding to send messages.')
      }
      const trimmed = content?.trim()
      if (!trimmed) return null

      const created = await sendChatMessage(
        {
          receiver_id: receiverId,
          content: trimmed,
          blood_request_id: bloodRequestId || undefined,
          connection_request_id: connectionRequestId || undefined,
        },
        accessToken
      )

      if (created) {
        applyIncomingMessage(created)
        if (channelRef.current) {
          channelRef.current.send({
            type: 'broadcast',
            event: 'chat-message',
            payload: created,
          })
        }
      }

      return created
    },
    [accessToken, applyIncomingMessage, canChat]
  )

  const notifyTyping = useCallback(
    (receiverId, isTyping) => {
      if (!canChat || !receiverId || !channelRef.current) return
      channelRef.current.send({
        type: 'broadcast',
        event: 'typing',
        payload: {
          sender_id: profileId,
          receiver_id: receiverId,
          is_typing: Boolean(isTyping),
        },
      })
    },
    [canChat, profileId]
  )

  const totalUnread = Object.values(unreadByPeer).reduce((sum, count) => sum + count, 0)

  const value = {
    canChat,
    conversations,
    contacts,
    threads,
    peersById,
    onlineIds,
    typingByPeer,
    unreadByPeer,
    totalUnread,
    loadingInbox,
    inboxError,
    realtimeStatus,
    isDrawerOpen,
    setIsDrawerOpen,
    openPopups,
    activePagePeerId,
    setActivePagePeerId,
    refreshInbox,
    loadThread,
    clearUnreadForPeer,
    openChatWith,
    closePopup,
    togglePopupMinimize,
    sendMessage,
    notifyTyping,
  }

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}
