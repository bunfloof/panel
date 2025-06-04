'use client'

import React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface FilesPaginationProps {
  currentPage: number
  totalPages: number
  pageSize: number
  totalCount: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  position: 'top' | 'bottom'
}

export default function FilesPagination({
  currentPage,
  totalPages,
  pageSize,
  totalCount,
  onPageChange,
  onPageSizeChange,
  position,
}: FilesPaginationProps) {
  const startIndex = currentPage * pageSize + 1
  const endIndex = Math.min((currentPage + 1) * pageSize, totalCount)

  if (totalPages <= 1 && position === 'bottom') return null

  const paginationControls = (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={currentPage === 0}
        onClick={() => onPageChange(currentPage - 1)}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>

      {/* Page numbers */}
      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
        const pageIndex =
          Math.max(0, Math.min(currentPage - 2, totalPages - 5)) + i
        return (
          <Button
            key={pageIndex}
            variant={pageIndex === currentPage ? 'default' : 'outline'}
            size="sm"
            onClick={() => onPageChange(pageIndex)}
          >
            {pageIndex + 1}
          </Button>
        )
      })}

      <Button
        variant="outline"
        size="sm"
        disabled={currentPage === totalPages - 1}
        onClick={() => onPageChange(currentPage + 1)}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  )

  if (position === 'top') {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 border-b">
        {/* Left side - pagination controls */}
        <div className="flex items-center gap-4">
          {paginationControls}

          {/* Page size selector */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Show:</span>
            <Select
              value={pageSize.toString()}
              onValueChange={(value) => onPageSizeChange(parseInt(value))}
            >
              <SelectTrigger className="w-20">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Right side - showing results info */}
        <div className="text-sm text-muted-foreground">
          Showing {startIndex}-{endIndex} of {totalCount.toLocaleString()} files
        </div>
      </div>
    )
  }

  // Bottom pagination - right aligned
  return (
    <div className="flex justify-end p-4">
      {paginationControls}
    </div>
  )
}
