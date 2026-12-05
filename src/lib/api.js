import { supabase } from './supabase'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')

function buildUrl(path, query) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  const base = `${API_BASE_URL}${cleanPath}`
  if (!query) return base

  const params = new URLSearchParams()
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      params.set(key, String(value).trim())
    }
  })
  const qs = params.toString()
  return qs ? `${base}?${qs}` : base
}

async function resolveAccessToken(explicitToken) {
  if (explicitToken) return explicitToken
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data?.session?.access_token || null
}

async function apiRequest(path, { method = 'GET', query, body, auth = false, token } = {}) {
  const headers = {}
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (auth) {
    const accessToken = await resolveAccessToken(token)
    if (!accessToken) {
      throw new Error('Your session has expired. Please sign in again.')
    }
    headers.Authorization = `Bearer ${accessToken}`
  }

  let response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('Unable to reach the BloodBridge backend server. Please make sure the backend is running.')
  }

  const text = await response.text()
  let payload = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    if (response.status === 404 && !API_BASE_URL && !import.meta.env.DEV) {
      throw new Error(
        'Backend API URL is not configured. Set VITE_API_BASE_URL to your deployed backend URL in Vercel Environment Variables.'
      )
    }
    const message = payload?.error || `Request failed with status ${response.status}`
    throw new Error(message)
  }

  return payload
}

export async function fetchRequests(filters = {}) {
  const res = await apiRequest('/api/requests', { query: filters })
  return res?.data || []
}

export async function createBloodRequest(payload, token) {
  const res = await apiRequest('/api/requests', {
    method: 'POST',
    body: payload,
    auth: true,
    token,
  })
  return res?.data
}

export async function fulfillBloodRequest(requestId, token) {
  const res = await apiRequest(`/api/requests/${encodeURIComponent(requestId)}/fulfill`, {
    method: 'PATCH',
    auth: true,
    token,
  })
  return res?.data
}

export async function fetchVerifiedDonors(filters = {}) {
  const res = await apiRequest('/api/donors', { query: filters })
  return res?.data || []
}

export async function completeDonorDonation(donorId, token) {
  const res = await apiRequest(`/api/donors/${encodeURIComponent(donorId)}/complete-donation`, {
    method: 'POST',
    auth: true,
    token,
  })
  return res?.data
}

export async function createConnection(payload, token) {
  const res = await apiRequest('/api/connections', {
    method: 'POST',
    body: payload,
    auth: true,
    token,
  })
  return res?.data
}

export async function fetchUserConnections(userId, token) {
  const res = await apiRequest(`/api/connections/user/${encodeURIComponent(userId)}`, {
    auth: true,
    token,
  })
  return res?.data || []
}

export async function fetchDonorConnections(donorId, token) {
  const res = await apiRequest(`/api/connections/donor/${encodeURIComponent(donorId)}`, {
    auth: true,
    token,
  })
  return res?.data || []
}

export async function respondToConnection(connectionId, status, token) {
  const res = await apiRequest(`/api/connections/${encodeURIComponent(connectionId)}/respond`, {
    method: 'PATCH',
    body: { status },
    auth: true,
    token,
  })
  return res?.data
}

export async function fetchRequestMessages(requestId, token) {
  const res = await apiRequest(`/api/requests/${encodeURIComponent(requestId)}/messages`, {
    auth: true,
    token,
  })
  return res?.data || []
}

export async function sendRequestMessage(requestId, content, token) {
  const res = await apiRequest(`/api/requests/${encodeURIComponent(requestId)}/messages`, {
    method: 'POST',
    body: { content },
    auth: true,
    token,
  })
  return res?.data
}

export async function verifyDonorByAdmin(donorId, approved, token) {
  const res = await apiRequest(`/api/admin/donors/${encodeURIComponent(donorId)}/verify`, {
    method: 'PATCH',
    body: { approved: Boolean(approved) },
    auth: true,
    token,
  })
  return res
}

export async function fetchChatContacts(token) {
  const res = await apiRequest('/api/chat/contacts', {
    auth: true,
    token,
  })
  return res?.data || []
}

export async function fetchChatConversations(token) {
  const res = await apiRequest('/api/chat/conversations', {
    auth: true,
    token,
  })
  return res?.data || []
}

export async function fetchChatThread(peerId, token) {
  const res = await apiRequest(`/api/chat/messages/${encodeURIComponent(peerId)}`, {
    auth: true,
    token,
  })
  return {
    peer: res?.peer || null,
    messages: res?.data || [],
  }
}

export async function sendChatMessage(payload, token) {
  const res = await apiRequest('/api/chat/messages', {
    method: 'POST',
    body: payload,
    auth: true,
    token,
  })
  return res?.data
}
