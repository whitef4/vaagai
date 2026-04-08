import type { AuthUser } from '../store/authStore'

const USERS_STORAGE_KEY = 'vaagay-auth-users-v1'

type StoredAuthUser = AuthUser & {
  password: string
  createdAtIso: string
}

type RegisterMockUserInput = {
  name: string
  email: string
  phone: string
  password: string
}

type AuthResult =
  | { ok: true; user: AuthUser }
  | { ok: false; error: string }

const normalizeEmail = (value: string) => value.trim().toLowerCase()

const toAuthUser = (user: StoredAuthUser): AuthUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
})

const safeReadUsers = (): StoredAuthUser[] => {
  if (typeof window === 'undefined') return []

  try {
    const raw = window.localStorage.getItem(USERS_STORAGE_KEY)
    if (!raw) return []

    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []

    return parsed
      .map((item) => {
        const candidate = item as Partial<StoredAuthUser>
        if (
          typeof candidate.id !== 'string' ||
          typeof candidate.name !== 'string' ||
          typeof candidate.email !== 'string' ||
          typeof candidate.phone !== 'string' ||
          typeof candidate.password !== 'string' ||
          typeof candidate.createdAtIso !== 'string'
        ) {
          return null
        }

        return {
          id: candidate.id,
          name: candidate.name,
          email: normalizeEmail(candidate.email),
          phone: candidate.phone,
          password: candidate.password,
          createdAtIso: candidate.createdAtIso,
        }
      })
      .filter((item): item is StoredAuthUser => item !== null)
  } catch {
    return []
  }
}

const safeWriteUsers = (users: StoredAuthUser[]) => {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users))
}

export const findMockUserByEmail = (email: string) => {
  const normalizedEmail = normalizeEmail(email)
  const users = safeReadUsers()
  return users.find((user) => user.email === normalizedEmail) ?? null
}

export const registerMockUser = (input: RegisterMockUserInput): AuthResult => {
  const users = safeReadUsers()
  const normalizedEmail = normalizeEmail(input.email)

  if (users.some((user) => user.email === normalizedEmail)) {
    return { ok: false, error: 'An account already exists with this email.' }
  }

  if (users.some((user) => user.phone === input.phone.trim())) {
    return { ok: false, error: 'An account already exists with this phone number.' }
  }

  const nextUser: StoredAuthUser = {
    id: `usr_${Date.now().toString(36)}_${Math.floor(Math.random() * 9000 + 1000).toString(36)}`,
    name: input.name.trim(),
    email: normalizedEmail,
    phone: input.phone.trim(),
    password: input.password,
    createdAtIso: new Date().toISOString(),
  }

  safeWriteUsers([nextUser, ...users])

  return {
    ok: true,
    user: toAuthUser(nextUser),
  }
}

export const loginMockUser = (email: string, password: string): AuthResult => {
  const user = findMockUserByEmail(email)
  if (!user) return { ok: false, error: 'No account found with this email address.' }

  if (user.password !== password) {
    return { ok: false, error: 'Incorrect password. Please try again.' }
  }

  return {
    ok: true,
    user: toAuthUser(user),
  }
}
