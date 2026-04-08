import type { PersistStorage, StorageValue } from 'zustand/middleware'

const readRawItem = (key: string) => {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

const writeRawItem = (key: string, value: string) => {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore quota/permission errors to prevent runtime crashes.
  }
}

const deleteRawItem = (key: string) => {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Ignore storage errors.
  }
}

export const createSafePersistStorage = <T>(): PersistStorage<T> => ({
  getItem: (name) => {
    const raw = readRawItem(name)
    if (!raw) return null

    try {
      const parsed = JSON.parse(raw) as StorageValue<T>
      if (!parsed || typeof parsed !== 'object') {
        deleteRawItem(name)
        return null
      }
      return parsed
    } catch {
      deleteRawItem(name)
      return null
    }
  },
  setItem: (name, value) => {
    try {
      writeRawItem(name, JSON.stringify(value))
    } catch {
      // Ignore serialization/storage errors.
    }
  },
  removeItem: (name) => {
    deleteRawItem(name)
  },
})

