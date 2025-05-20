import {
  Pagination as PaginationRoot,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'

interface PaginationProps {
  totalPages: number
  currentPage: number
  onPageChange: (page: number) => void
}

export function Pagination({ totalPages, currentPage, onPageChange }: PaginationProps) {
  // Generate page numbers to display
  const generatePages = () => {
    const pages = []
    const maxPagesToShow = 5 // Maximum number of pages to show excluding previous and next buttons
    
    // Always show first page
    pages.push(1)
    
    if (totalPages <= maxPagesToShow) {
      // If total pages is less than max to show, just list them all
      for (let i = 2; i <= totalPages; i++) {
        pages.push(i)
      }
    } else {
      // Complex pagination with ellipsis
      
      if (currentPage <= 3) {
        // Near the start, show first few pages: 1 2 3 4 ... 10
        for (let i = 2; i <= Math.min(4, totalPages - 1); i++) {
          pages.push(i)
        }
        if (totalPages > 4) pages.push('ellipsis-end')
        
      } else if (currentPage >= totalPages - 2) {
        // Near the end, show last few pages: 1 ... 7 8 9 10
        if (totalPages > 4) pages.push('ellipsis-start')
        for (let i = Math.max(2, totalPages - 3); i < totalPages; i++) {
          pages.push(i)
        }
        
      } else {
        // Somewhere in the middle: 1 ... 4 5 6 ... 10
        pages.push('ellipsis-start')
        pages.push(currentPage - 1)
        pages.push(currentPage)
        pages.push(currentPage + 1)
        if (currentPage + 1 < totalPages - 1) pages.push('ellipsis-end')
      }
      
      // Always add the last page if not already added
      if (totalPages > 1 && !pages.includes(totalPages)) {
        pages.push(totalPages)
      }
    }
    
    return pages
  }
  
  const pages = generatePages()
  
  return (
    <PaginationRoot>
      <PaginationContent>
        {/* Previous Page Button */}
        <PaginationItem>
          <PaginationPrevious 
            onClick={() => currentPage > 1 && onPageChange(currentPage - 1)}
            className={currentPage <= 1 ? 'pointer-events-none opacity-50' : ''}
            href="#"
          />
        </PaginationItem>
        
        {/* Page Numbers */}
        {pages.map((page, i) => (
          <PaginationItem key={`${page}-${i}`}>
            {page === 'ellipsis-start' || page === 'ellipsis-end' ? (
              <PaginationEllipsis />
            ) : (
              <PaginationLink 
                href="#"
                isActive={page === currentPage}
                onClick={(e) => {
                  e.preventDefault()
                  if (typeof page === 'number') {
                    onPageChange(page)
                  }
                }}
              >
                {page}
              </PaginationLink>
            )}
          </PaginationItem>
        ))}
        
        {/* Next Page Button */}
        <PaginationItem>
          <PaginationNext 
            onClick={() => currentPage < totalPages && onPageChange(currentPage + 1)}
            className={currentPage >= totalPages ? 'pointer-events-none opacity-50' : ''}
            href="#"
          />
        </PaginationItem>
      </PaginationContent>
    </PaginationRoot>
  )
} 