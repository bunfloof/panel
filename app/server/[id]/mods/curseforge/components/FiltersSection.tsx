import React, { useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { ModLoaderType } from '@/api/v1/curseforge'
import type { Category } from '@/api/v1/curseforge'
import { MINECRAFT_VERSIONS } from '../data/minecraftVersions'

interface FiltersSectionProps {
  categories?: Category[]
  selectedClass: number | null // Added for filtering categories
  selectedModLoaders: ModLoaderType[]
  selectedGameVersion: string // Changed to single selection
  selectedCategories: number[]
  onModLoadersChange: (loaders: ModLoaderType[]) => void
  onGameVersionChange: (version: string) => void // Changed to single version handler
  onCategoriesChange: (categories: number[]) => void
}

// Available mod loaders for filtering
const AVAILABLE_MOD_LOADERS = [
  { type: ModLoaderType.Forge, name: 'Forge' },
  { type: ModLoaderType.Fabric, name: 'Fabric' },
  { type: ModLoaderType.NeoForge, name: 'NeoForge' },
  { type: ModLoaderType.Quilt, name: 'Quilt' },
]

export default function FiltersSection({
  categories,
  selectedClass,
  selectedModLoaders,
  selectedGameVersion,
  selectedCategories,
  onModLoadersChange,
  onGameVersionChange,
  onCategoriesChange,
}: FiltersSectionProps) {
  const [openCategories, setOpenCategories] = useState<Set<number>>(new Set())

  // Toggle mod loader selection
  const toggleModLoader = (loader: ModLoaderType) => {
    if (selectedModLoaders.includes(loader)) {
      onModLoadersChange(selectedModLoaders.filter((l) => l !== loader))
    } else {
      onModLoadersChange([...selectedModLoaders, loader])
    }
  }

  // Toggle category selection
  const toggleCategory = (categoryId: number) => {
    if (selectedCategories.includes(categoryId)) {
      onCategoriesChange(selectedCategories.filter((c) => c !== categoryId))
    } else {
      onCategoriesChange([...selectedCategories, categoryId])
    }
  }

  // Toggle parent category - selects/deselects all children
  const toggleParentCategory = (
    parentCategory: Category & { children: Category[] }
  ) => {
    const allChildIds = parentCategory.children.map((child) => child.id)
    const parentId = parentCategory.id
    const allIds = [parentId, ...allChildIds]

    // Check if parent or any children are selected
    const someSelected = allIds.some((id) => selectedCategories.includes(id))

    if (someSelected) {
      // If any are selected, deselect all
      onCategoriesChange(
        selectedCategories.filter((id) => !allIds.includes(id))
      )
    } else {
      // If none are selected, select all
      onCategoriesChange([...selectedCategories, ...allIds])
    }
  }

  // Check if parent category should be indeterminate (some children selected)
  const getParentCheckboxState = (
    parentCategory: Category & { children: Category[] }
  ) => {
    const allChildIds = parentCategory.children.map((child) => child.id)
    const parentId = parentCategory.id
    const allIds = [parentId, ...allChildIds]

    const selectedCount = allIds.filter((id) =>
      selectedCategories.includes(id)
    ).length

    if (selectedCount === 0) return { checked: false, indeterminate: undefined }
    if (selectedCount === allIds.length)
      return { checked: true, indeterminate: undefined }
    return { checked: false, indeterminate: true }
  }

  // Toggle category collapsible state
  const toggleCategoryOpen = (categoryId: number) => {
    const newOpen = new Set(openCategories)
    if (newOpen.has(categoryId)) {
      newOpen.delete(categoryId)
    } else {
      newOpen.add(categoryId)
    }
    setOpenCategories(newOpen)
  }

  // Build hierarchical category structure - filter by selectedClass
  const categoryTree = React.useMemo(() => {
    if (!categories) return []

    // Filter categories by the selected class (browse by)
    const relevantCategories = selectedClass
      ? categories.filter(
          (category) => category.classId === selectedClass && !category.isClass
        )
      : categories.filter((category) => !category.isClass) // If no class selected, show all non-class categories

    // Create a map of all categories by ID for quick lookup
    const categoryMap = new Map<number, Category>()
    relevantCategories.forEach((category) => {
      categoryMap.set(category.id, category)
    })

    // Build parent-child relationships
    const parentMap = new Map<number, Category[]>()
    const childrenIds = new Set<number>() // Track all categories that are children of others

    relevantCategories.forEach((category) => {
      if (
        category.parentCategoryId &&
        category.parentCategoryId !== category.id
      ) {
        // This category has a parent - check if parent exists in our filtered set
        if (categoryMap.has(category.parentCategoryId)) {
          // Parent exists in our filtered categories
          if (!parentMap.has(category.parentCategoryId)) {
            parentMap.set(category.parentCategoryId, [])
          }
          parentMap.get(category.parentCategoryId)!.push(category)
          childrenIds.add(category.id) // Mark this as a child
        }
        // If parent doesn't exist in filtered set, treat as root
      }
      // If no parentCategoryId or parentCategoryId === categoryId, treat as root
    })

    // Root categories are those that are not children of any other category in our filtered set
    const rootCategories = relevantCategories.filter(
      (category) => !childrenIds.has(category.id)
    )

    // Build tree structure with children
    const buildTree = (
      category: Category
    ): Category & { children: Category[] } => {
      const children = parentMap.get(category.id) || []
      return {
        ...category,
        children: children.map(buildTree), // Recursively build children
      }
    }

    // Build the tree and sort by displayIndex
    const result = rootCategories
      .map(buildTree)
      .sort((a, b) => a.displayIndex - b.displayIndex)

    return result
  }, [categories, selectedClass])

  // Get all game versions - already in order from newest to oldest
  const allVersions = React.useMemo(() => {
    return MINECRAFT_VERSIONS
  }, [])

  return (
    <div className="space-y-6">
      {/* Mod Loaders */}
      <div>
        <h4 className="font-medium text-sm mb-3">Mod Loaders</h4>
        <div className="space-y-2">
          {AVAILABLE_MOD_LOADERS.map(({ type, name }) => (
            <div key={type} className="flex items-center space-x-2">
              <Checkbox
                id={`loader-${type}`}
                checked={selectedModLoaders.includes(type)}
                onCheckedChange={() => toggleModLoader(type)}
              />
              <Label
                htmlFor={`loader-${type}`}
                className="text-sm cursor-pointer"
              >
                {name}
              </Label>
            </div>
          ))}
        </div>
      </div>

      {/* Game Versions - Changed to dropdown */}
      <div>
        <h4 className="font-medium text-sm mb-3">Game Version</h4>
        <Select
          value={selectedGameVersion || 'all'}
          onValueChange={(value) =>
            onGameVersionChange(value === 'all' ? '' : value)
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select version..." />
          </SelectTrigger>
          <SelectContent className="max-h-64">
            <SelectItem value="all">All Versions</SelectItem>
            {allVersions.map((version) => (
              <SelectItem key={version} value={version}>
                {version}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="text-xs text-muted-foreground mt-1">
          {MINECRAFT_VERSIONS.length} versions available
        </div>
      </div>

      {/* Categories */}
      <div>
        <h4 className="font-medium text-sm">Categories</h4>
        <div className="text-xs text-muted-foreground mb-2">
          {selectedClass
            ? `Filtered by ${
                categories?.find((c) => c.id === selectedClass)?.name ||
                'Browse By'
              }`
            : 'All categories'}{' '}
          - {categoryTree.length} groups
        </div>
        <div className="space-y-1 max-h-96 overflow-y-auto">
          {categoryTree.length > 0 ? (
            categoryTree.map((parentCategory) => (
              <div key={`parent-${parentCategory.id}`}>
                {parentCategory.children.length > 0 ? (
                  // Parent category with children - collapsible
                  <Collapsible
                    open={openCategories.has(parentCategory.id)}
                    onOpenChange={() => toggleCategoryOpen(parentCategory.id)}
                  >
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id={`parent-category-${parentCategory.id}`}
                        {...getParentCheckboxState(parentCategory)}
                        onCheckedChange={() =>
                          toggleParentCategory(parentCategory)
                        }
                      />
                      <CollapsibleTrigger className="flex items-center flex-1 text-left p-1 hover:bg-muted rounded">
                        {openCategories.has(parentCategory.id) ? (
                          <ChevronDown className="h-4 w-4 mr-1" />
                        ) : (
                          <ChevronRight className="h-4 w-4 mr-1" />
                        )}
                        <Label
                          htmlFor={`parent-category-${parentCategory.id}`}
                          className="text-sm font-medium cursor-pointer"
                        >
                          {parentCategory.name} (
                          {parentCategory.children.length})
                        </Label>
                      </CollapsibleTrigger>
                    </div>

                    <CollapsibleContent className="ml-5 space-y-2 pt-2">
                      {parentCategory.children.map((childCategory) => (
                        <div
                          key={`child-${childCategory.id}`}
                          className="flex items-center space-x-2"
                        >
                          <Checkbox
                            id={`category-${childCategory.id}`}
                            checked={selectedCategories.includes(
                              childCategory.id
                            )}
                            onCheckedChange={() =>
                              toggleCategory(childCategory.id)
                            }
                          />
                          <Label
                            htmlFor={`category-${childCategory.id}`}
                            className="text-sm cursor-pointer"
                          >
                            {childCategory.name}
                          </Label>
                        </div>
                      ))}
                    </CollapsibleContent>
                  </Collapsible>
                ) : (
                  // Standalone category - direct checkbox
                  <div className="flex items-center space-x-2 py-1">
                    <Checkbox
                      id={`standalone-category-${parentCategory.id}`}
                      checked={selectedCategories.includes(parentCategory.id)}
                      onCheckedChange={() => toggleCategory(parentCategory.id)}
                    />
                    <Label
                      htmlFor={`standalone-category-${parentCategory.id}`}
                      className="text-sm cursor-pointer"
                    >
                      {parentCategory.name}
                    </Label>
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="text-sm text-muted-foreground">
              {categories
                ? 'No categories found for this browse by selection'
                : 'Loading categories...'}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
