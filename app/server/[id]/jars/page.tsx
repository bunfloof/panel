'use client'

import { useState, useMemo } from 'react'
import useSWR from 'swr'
import { getTypes } from '@/api/v1/mcjars'
import type { ServerType } from '@/api/v1/mcjars'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Search, Filter } from 'lucide-react'
import BrowseBySection from './components/BrowseBySection'
import FiltersSection from './components/FiltersSection'
import SearchResults from './components/SearchResults'
import SearchTags from './components/SearchTags'

// Sort options for server jars
export type SortField = 'name' | 'builds' | 'updated' | 'experimental'
export type SortOrder = 'asc' | 'desc'

export default function JarsPage() {
  // Search state
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null) // Default to All
  const [selectedCompatibility, setSelectedCompatibility] = useState<string[]>(
    []
  )
  const [sortField, setSortField] = useState<SortField>('experimental') // Default to stable first
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  // Fetch data with SWR
  const {
    data: typesData,
    error: typesError,
    isLoading: typesLoading,
  } = useSWR('mcjars-types', getTypes, { revalidateOnFocus: false })

  // Process and filter server types
  const { filteredResults, allCategories, allCompatibility } = useMemo(() => {
    if (!typesData?.types) {
      return {
        filteredResults: [],
        allCategories: [],
        allCompatibility: [],
      }
    }

    // Extract all server types from all categories
    const allServerTypes: Array<{
      key: string
      type: ServerType
      category: string
    }> = []

    // Extract categories and server types
    const categories = Object.keys(typesData.types)
    Object.entries(typesData.types).forEach(([category, types]) => {
      Object.entries(types).forEach(([key, type]) => {
        allServerTypes.push({ key, type, category })
      })
    })

    // Apply filters
    let filtered = allServerTypes

    // Filter by category
    if (selectedCategory && selectedCategory !== 'All') {
      filtered = filtered.filter((item) => item.category === selectedCategory)
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (item) =>
          item.type.name.toLowerCase().includes(query) ||
          item.type.description.toLowerCase().includes(query) ||
          item.key.toLowerCase().includes(query)
      )
    }

    // Filter by compatibility
    if (selectedCompatibility.length > 0) {
      filtered = filtered.filter((item) =>
        selectedCompatibility.some((compat) =>
          item.type.compatibility.includes(compat)
        )
      )
    }

    // Always show experimental and deprecated

    // Sort results
    filtered.sort((a, b) => {
      let comparison = 0
      switch (sortField) {
        case 'name':
          comparison = a.type.name.localeCompare(b.type.name)
          break
        case 'builds':
          comparison = a.type.builds - b.type.builds
          break
        case 'updated':
          // We don't have update dates, so sort by builds as fallback
          comparison = a.type.builds - b.type.builds
          break
        case 'experimental':
          comparison = Number(a.type.experimental) - Number(b.type.experimental)
          break
        default:
          comparison = 0
      }
      return sortOrder === 'desc' ? -comparison : comparison
    })

    // Extract all unique compatibility options for filters
    const allCompatibility = Array.from(
      new Set(allServerTypes.flatMap((item) => item.type.compatibility))
    ).sort()

    return {
      filteredResults: filtered,
      allCategories: ['All', ...categories],
      allCompatibility: allCompatibility,
    }
  }, [
    typesData,
    selectedCategory,
    searchQuery,
    selectedCompatibility,
    sortField,
    sortOrder,
  ])

  // Handle search
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    // Search is handled automatically by the useMemo above
  }

  // Clear all filters
  const clearAllFilters = () => {
    setSearchQuery('')
    setSelectedCategory(null)
    setSelectedCompatibility([])
  }

  // Filter components for reuse
  const FilterComponents = () => (
    <>
      <BrowseBySection
        categories={allCategories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />
      <FiltersSection
        allCompatibility={allCompatibility}
        selectedCompatibility={selectedCompatibility}
        onCompatibilityChange={setSelectedCompatibility}
      />
    </>
  )

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b">
        <div className="container mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold">Browse Server Jars</h1>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-6">
        <div className="flex gap-6">
          {/* Desktop Sidebar */}
          <div className="hidden lg:block w-64 flex-shrink-0">
            <div className="space-y-6">
              <FilterComponents />
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-1">
            {/* Search Bar and Mobile Filter Button */}
            <div className="mb-4">
              <form onSubmit={handleSearch} className="flex gap-2">
                <Input
                  type="text"
                  placeholder="Search for server jars..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="flex-1"
                />
                <Button type="submit">
                  <Search className="h-4 w-4" />
                </Button>
                {/* Mobile Filter Button */}
                <Sheet
                  open={mobileFiltersOpen}
                  onOpenChange={setMobileFiltersOpen}
                >
                  <SheetTrigger asChild>
                    <Button variant="outline" className="lg:hidden">
                      <Filter className="h-4 w-4" />
                    </Button>
                  </SheetTrigger>
                  <SheetContent
                    side="right"
                    className="w-80 overflow-y-auto p-6"
                  >
                    <SheetHeader className="m-0 p-0">
                      <SheetTitle>Filters</SheetTitle>
                    </SheetHeader>
                    <div className="space-y-6 mt-2">
                      <FilterComponents />
                    </div>
                  </SheetContent>
                </Sheet>
              </form>
            </div>

            {/* Search Tags */}
            <SearchTags
              selectedCategory={selectedCategory}
              selectedCompatibility={selectedCompatibility}
              searchQuery={searchQuery}
              onClearCategory={() => setSelectedCategory(null)}
              onClearCompatibility={(compat: string) =>
                setSelectedCompatibility((prev) =>
                  prev.filter((c) => c !== compat)
                )
              }
              onClearSearch={() => setSearchQuery('')}
              onClearAll={clearAllFilters}
            />

            {/* Results */}
            <SearchResults
              results={filteredResults}
              loading={typesLoading}
              error={typesError}
              sortField={sortField}
              sortOrder={sortOrder}
              onSortChange={(field: SortField, order: SortOrder) => {
                setSortField(field)
                setSortOrder(order)
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
