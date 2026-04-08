const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000'

export const getAdminAuthHeaders = () => {
  const token = localStorage.getItem('vaagay_admin_token')
  const csrfToken = localStorage.getItem('vaagay_admin_csrf')
  return {
    token,
    headers: {
      Authorization: `Bearer ${token ?? ''}`,
      'x-admin-csrf': csrfToken ?? '',
      'Content-Type': 'application/json',
    },
  }
}

const requestJson = async <T>(url: string, init?: RequestInit) => {
  const response = await fetch(url, init)
  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }
  if (!response.ok) {
    const parsedPayload = payload as { message?: string; errors?: { fieldErrors?: Record<string, string[]> } } | null
    let message = parsedPayload?.message ?? `Request failed with status ${response.status}`
    if (message === 'Invalid payload') {
      const fieldErrors = parsedPayload?.errors?.fieldErrors
      if (fieldErrors) {
        const firstErrorList = Object.values(fieldErrors).find((items) => Array.isArray(items) && items.length > 0)
        if (firstErrorList?.[0]) {
          message = firstErrorList[0]
        }
      }
    }
    throw new Error(message)
  }
  return payload as T
}

export const adminGet = async <T>(path: string) => {
  const { token, headers } = getAdminAuthHeaders()
  if (!token) throw new Error('Admin session missing')
  return requestJson<T>(`${apiBaseUrl}${path}`, { headers: { Authorization: headers.Authorization } })
}

export const adminPatch = async <T>(path: string, body: object) => {
  const { token, headers } = getAdminAuthHeaders()
  if (!token) throw new Error('Admin session missing')
  return requestJson<T>(`${apiBaseUrl}${path}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(body),
  })
}

export const adminPost = async <T>(path: string, body: object) => {
  const { token, headers } = getAdminAuthHeaders()
  if (!token) throw new Error('Admin session missing')
  return requestJson<T>(`${apiBaseUrl}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
}

export const adminPostFormData = async <T>(path: string, body: FormData) => {
  const { token, headers } = getAdminAuthHeaders()
  if (!token) throw new Error('Admin session missing')
  return requestJson<T>(`${apiBaseUrl}${path}`, {
    method: 'POST',
    headers: { Authorization: headers.Authorization, 'x-admin-csrf': headers['x-admin-csrf'] },
    body,
  })
}

export const adminPut = async <T>(path: string, body: object) => {
  const { token, headers } = getAdminAuthHeaders()
  if (!token) throw new Error('Admin session missing')
  return requestJson<T>(`${apiBaseUrl}${path}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  })
}

export const adminDelete = async (path: string) => {
  const { token, headers } = getAdminAuthHeaders()
  if (!token) throw new Error('Admin session missing')
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: 'DELETE',
    headers: { Authorization: headers.Authorization, 'x-admin-csrf': headers['x-admin-csrf'] },
  })
  if (!response.ok) {
    let payload: unknown = null
    try {
      payload = await response.json()
    } catch {
      payload = null
    }
    throw new Error((payload as { message?: string } | null)?.message ?? 'Delete failed')
  }
}

export const adminBaseUrl = apiBaseUrl
