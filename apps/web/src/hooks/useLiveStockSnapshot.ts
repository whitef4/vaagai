import { useCallback, useEffect, useMemo, useState } from 'react'

import { fetchProducts } from '../lib/api'

export type StockSyncItem = {
  key: string
  productId: string
  variantId?: string
  quantity: number
  name: string
}

type LiveStockProduct = {
  productId: string
  name: string
  stockStatus: string
  stockQuantity: number
  inStock: boolean
}

export type LiveStockSnapshot = {
  byProductId: Record<string, LiveStockProduct>
  variantToProductId: Record<string, string>
  fetchedAt: number
}

export type ItemStockInfo = {
  itemKey: string
  productId: string
  productName: string
  status: 'unknown' | 'out' | 'low' | 'ok'
  available: number | null
  maxForItem: number | null
  isExceeded: boolean
  isOutOfStock: boolean
}

export type StockIssueReport = {
  hasBlockingIssues: boolean
  blockingItems: ItemStockInfo[]
  itemInfoByKey: Record<string, ItemStockInfo>
}

const STOCK_SYNC_INTERVAL_MS = 30000

const emptySnapshot: LiveStockSnapshot = {
  byProductId: {},
  variantToProductId: {},
  fetchedAt: 0,
}

const toSnapshotFromProducts = (items: StockSyncItem[], products: Awaited<ReturnType<typeof fetchProducts>>) => {
  const watchedProductIds = new Set(items.map((item) => item.productId))
  const watchedVariantIds = new Set(
    items.map((item) => item.variantId).filter((value): value is string => Boolean(value)),
  )

  const byProductId: Record<string, LiveStockProduct> = {}
  const variantToProductId: Record<string, string> = {}

  for (const product of products) {
    let includesWatchedVariant = false
    for (const variant of product.variants) {
      variantToProductId[variant.id] = product.id
      if (watchedVariantIds.has(variant.id)) includesWatchedVariant = true
    }

    if (!watchedProductIds.has(product.id) && !includesWatchedVariant) continue

    const stockQuantity = Math.max(0, Math.floor(product.stockQuantity))
    byProductId[product.id] = {
      productId: product.id,
      name: product.name,
      stockStatus: product.stockStatus,
      stockQuantity,
      inStock: product.stockStatus === 'IN_STOCK' && stockQuantity > 0,
    }
  }

  return {
    byProductId,
    variantToProductId,
    fetchedAt: Date.now(),
  } satisfies LiveStockSnapshot
}

const resolveProductId = (item: StockSyncItem, snapshot: LiveStockSnapshot) =>
  item.variantId ? snapshot.variantToProductId[item.variantId] ?? item.productId : item.productId

export const buildStockIssueReport = (items: StockSyncItem[], snapshot: LiveStockSnapshot): StockIssueReport => {
  const requestedByProductId = items.reduce<Record<string, number>>((accumulator, item) => {
    const resolvedProductId = resolveProductId(item, snapshot)
    accumulator[resolvedProductId] = (accumulator[resolvedProductId] ?? 0) + item.quantity
    return accumulator
  }, {})

  const itemInfoByKey: Record<string, ItemStockInfo> = {}
  const blockingItems: ItemStockInfo[] = []

  for (const item of items) {
    const resolvedProductId = resolveProductId(item, snapshot)
    const stock = snapshot.byProductId[resolvedProductId]

    if (!stock) {
      itemInfoByKey[item.key] = {
        itemKey: item.key,
        productId: resolvedProductId,
        productName: item.name,
        status: 'unknown',
        available: null,
        maxForItem: null,
        isExceeded: false,
        isOutOfStock: false,
      }
      continue
    }

    const available = Math.max(0, stock.stockQuantity)
    const requestedTotal = requestedByProductId[resolvedProductId] ?? item.quantity
    const maxForItem = Math.max(0, available - Math.max(0, requestedTotal - item.quantity))
    const isOutOfStock = !stock.inStock
    const isExceeded = !isOutOfStock && item.quantity > maxForItem
    const isLowStock = !isOutOfStock && available < 10

    const itemInfo: ItemStockInfo = {
      itemKey: item.key,
      productId: resolvedProductId,
      productName: stock.name || item.name,
      status: isOutOfStock ? 'out' : isLowStock ? 'low' : 'ok',
      available,
      maxForItem,
      isExceeded,
      isOutOfStock,
    }

    itemInfoByKey[item.key] = itemInfo

    if (isOutOfStock || isExceeded) {
      blockingItems.push(itemInfo)
    }
  }

  return {
    hasBlockingIssues: blockingItems.length > 0,
    blockingItems,
    itemInfoByKey,
  }
}

export const useLiveStockSnapshot = (items: StockSyncItem[]) => {
  const [snapshot, setSnapshot] = useState<LiveStockSnapshot>(emptySnapshot)
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncError, setSyncError] = useState<string | null>(null)

  const stockWatchSignature = useMemo(
    () =>
      items
        .map((item) => `${item.productId}:${item.variantId ?? ''}`)
        .sort()
        .join('|'),
    [items],
  )

  const refreshStock = useCallback(async () => {
    if (!stockWatchSignature) {
      setSnapshot(emptySnapshot)
      setSyncError(null)
      return emptySnapshot
    }

    setIsSyncing(true)
    try {
      const products = await fetchProducts()
      const nextSnapshot = toSnapshotFromProducts(items, products)
      setSnapshot(nextSnapshot)
      setSyncError(null)
      return nextSnapshot
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'Unable to sync live stock.')
      return null
    } finally {
      setIsSyncing(false)
    }
  }, [items, stockWatchSignature])

  useEffect(() => {
    if (!stockWatchSignature) return
    void refreshStock()
    const timerId = window.setInterval(() => {
      void refreshStock()
    }, STOCK_SYNC_INTERVAL_MS)
    return () => {
      window.clearInterval(timerId)
    }
  }, [refreshStock, stockWatchSignature])

  const stockReport = useMemo(() => buildStockIssueReport(items, snapshot), [items, snapshot])

  return {
    snapshot,
    stockReport,
    isSyncing,
    syncError,
    lastSyncedAt: snapshot.fetchedAt || null,
    refreshStock,
  }
}
