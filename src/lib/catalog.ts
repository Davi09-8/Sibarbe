export type CatalogEntry = {
  id: string
  title: string
  description: string
  category: string
  area: string
  city: string
  condition: string
  price: number
  createdAt: string
  tags?: string[]
  areaType?: string
  source?: string
  status?: string
}

export type CatalogFilters = {
  city: string
  search: string
  category: string
  maxPrice: string
  condition: string
  onlyFavorites: boolean
  favorites: string[]
  sort: string
  minPrice?: string
  area?: string
  areaType?: string
  source?: string
  includeReserved?: boolean
}

export function filterCatalog<T extends CatalogEntry>(products: T[], filters: CatalogFilters): T[] {
  const query = filters.search.trim().toLocaleLowerCase('id-ID')
  const areaQuery = (filters.area ?? '').trim().toLocaleLowerCase('id-ID')
  const floor = (filters.minPrice ?? '').trim() ? Number(filters.minPrice) : null
  const ceiling = filters.maxPrice.trim() ? Number(filters.maxPrice) : null
  const includeReserved = filters.includeReserved ?? false

  return products
    .filter((p) => {
      const status = p.status ?? 'available'
      const statusAllowed =
        status === 'available' || (includeReserved && status === 'reserved')

      const searchable = [
        p.title,
        p.description,
        p.category,
        p.area,
        ...(p.tags ?? []),
      ]
        .join(' ')
        .toLocaleLowerCase('id-ID')

      const minOk =
        floor === null || (Number.isFinite(floor) && floor >= 0 && p.price >= floor)
      const maxOk =
        ceiling === null || (Number.isFinite(ceiling) && ceiling >= 0 && p.price <= ceiling)

      return (
        statusAllowed &&
        p.city === filters.city &&
        (!filters.onlyFavorites || filters.favorites.includes(p.id)) &&
        (filters.category === 'Semua barang' || p.category === filters.category) &&
        (!query || searchable.includes(query)) &&
        minOk &&
        maxOk &&
        (!filters.condition || p.condition === filters.condition) &&
        (!filters.areaType || p.areaType === filters.areaType) &&
        (!areaQuery || p.area.toLocaleLowerCase('id-ID').includes(areaQuery)) &&
        (!filters.source || (p.source ?? 'penjual_sendiri') === filters.source)
      )
    })
    .sort((a, b) =>
      filters.sort === 'low'
        ? a.price - b.price
        : filters.sort === 'high'
          ? b.price - a.price
          : (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0),
    )
}
