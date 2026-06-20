'use client'

import { useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { searchMods, getCategories } from '@/api/v1/curseforge'
import { useServerStore } from '@/stores/serverStore'
import type { SearchModsParams, SortOrder } from '@/api/v1/curseforge'
import { ModsSearchSortField, ModLoaderType } from '@/api/v1/curseforge'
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

export default function CurseForgePage() {
  const server = useServerStore((s) => s.server)

  // Search state - set defaults
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedClass, setSelectedClass] = useState<number | null>(4471) // Modpacks class ID
  const [selectedModLoaders, setSelectedModLoaders] = useState<ModLoaderType[]>(
    []
  )
  const [selectedGameVersion, setSelectedGameVersion] = useState<string>('')
  const [selectedCategories, setSelectedCategories] = useState<number[]>([])
  const [sortField, setSortField] = useState<ModsSearchSortField>(
    ModsSearchSortField.Popularity // Default to Popularity
  )
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')
  const [currentPage, setCurrentPage] = useState(0)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  // Build search parameters
  const searchParams: SearchModsParams = {
    gameId: 432, // Minecraft
    searchFilter: searchQuery || undefined,
    classId: selectedClass || undefined,
    modLoaderTypes:
      selectedModLoaders.length > 0
        ? `[${selectedModLoaders.join(',')}]`
        : undefined,
    gameVersion: selectedGameVersion || undefined,
    categoryIds:
      selectedCategories.length > 0
        ? `[${selectedCategories.join(',')}]`
        : undefined,
    sortField,
    sortOrder,
    index: currentPage * 20,
    pageSize: 20,
  }

  // Fetch data with SWR
  const {
    data: searchResults,
    error: searchError,
    isLoading: searchLoading,
  } = useSWR(
    ['curseforge-search', searchParams],
    () => searchMods(searchParams),
    { revalidateOnFocus: false }
  )

  const { data: categories } = useSWR(
    'curseforge-categories',
    () => getCategories(432),
    { revalidateOnFocus: false }
  )

  // Handle search
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setCurrentPage(0) // Reset to first page when searching
  }

  // Clear all filters
  const clearAllFilters = () => {
    setSearchQuery('')
    setSelectedClass(4471) // Reset to modpacks
    setSelectedModLoaders([])
    setSelectedGameVersion('')
    setSelectedCategories([])
    setCurrentPage(0)
  }

  // Get browse by name
  const getBrowseByName = (classId: number | null): string => {
    if (!classId || !categories) return 'All'

    // Find a category with this classId to get the browse by name
    const category = categories.data.find((cat) => cat.id === classId)
    if (!category) return 'Unknown'

    // Map common class names
    const classMap: Record<string, string> = {
      shaders: 'Shaders',
      'mc-mods': 'Mods',
      modpacks: 'Modpacks',
      customization: 'Customization',
      'mc-addons': 'Addons',
      'data-packs': 'Data Packs',
      'bukkit-plugins': 'Bukkit Plugins',
      worlds: 'Worlds',
      'texture-packs': 'Resource Packs',
    }

    return classMap[category.slug] || category.name
  }

  // Filter components for reuse
  const FilterComponents = () => (
    <>
      <BrowseBySection
        categories={categories?.data}
        selectedClass={selectedClass}
        onSelectClass={setSelectedClass}
      />
      <FiltersSection
        categories={categories?.data}
        selectedClass={selectedClass}
        selectedModLoaders={selectedModLoaders}
        selectedGameVersion={selectedGameVersion}
        selectedCategories={selectedCategories}
        onModLoadersChange={setSelectedModLoaders}
        onGameVersionChange={setSelectedGameVersion}
        onCategoriesChange={setSelectedCategories}
      />
    </>
  )

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b">
        <div className="container mx-auto px-4 py-6 flex items-center justify-between gap-4">
          <h1 className="text-3xl font-bold">Browse CurseForge Mods</h1>
          {server && (
            <Button asChild variant="outline">
              <Link href={`/server/${server.id}/utilities/cfpc`}>
                <i className="fa-sharp fa-solid fa-flask-round-potion" />
                Import from profile code
              </Link>
            </Button>
          )}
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
                  placeholder="Search for mods..."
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
              selectedClass={selectedClass}
              selectedModLoaders={selectedModLoaders}
              selectedGameVersion={selectedGameVersion}
              selectedCategories={selectedCategories}
              searchQuery={searchQuery}
              categories={categories?.data}
              onClearClass={() => setSelectedClass(null)}
              onClearModLoader={(loader: ModLoaderType) =>
                setSelectedModLoaders((prev) =>
                  prev.filter((l) => l !== loader)
                )
              }
              onClearGameVersion={() => setSelectedGameVersion('')}
              onClearCategory={(categoryId: number) =>
                setSelectedCategories((prev) =>
                  prev.filter((c) => c !== categoryId)
                )
              }
              onClearSearch={() => setSearchQuery('')}
              onClearAll={clearAllFilters}
              getBrowseByName={getBrowseByName}
            />

            {/* Results */}
            <SearchResults
              results={searchResults}
              loading={searchLoading}
              error={searchError}
              sortField={sortField}
              sortOrder={sortOrder}
              currentPage={currentPage}
              onSortChange={(field: ModsSearchSortField, order: SortOrder) => {
                setSortField(field)
                setSortOrder(order)
                setCurrentPage(0)
              }}
              onPageChange={setCurrentPage}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
