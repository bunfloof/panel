'use client'

import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Download, ChevronDown, Monitor, Server } from 'lucide-react'
import SaveJarModal from './SaveJarModal'

interface JarDownloadButtonProps {
  downloadUrl: string
  fileName: string
  fileSize?: number | null
}

export default function JarDownloadButton({
  downloadUrl,
  fileName,
  fileSize,
}: JarDownloadButtonProps) {
  const [showSaveModal, setShowSaveModal] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)

  // Handle dropdown close to remove focus
  const handleDropdownChange = (open: boolean) => {
    setDropdownOpen(open)
    if (!open) {
      // Remove focus from the button when dropdown closes
      setTimeout(() => {
        const activeElement = document.activeElement as HTMLElement
        if (activeElement && activeElement.blur) {
          activeElement.blur()
        }
      }, 0)
    }
  }

  // Handle direct download to PC
  const handleDownloadToPC = () => {
    setDropdownOpen(false)
    // Create a temporary link and trigger download
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = fileName
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Handle save to server modal
  const handleSaveToServer = () => {
    setDropdownOpen(false)
    setShowSaveModal(true)
  }

  return (
    <>
      <DropdownMenu open={dropdownOpen} onOpenChange={handleDropdownChange}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="flex items-center gap-2">
            <Download className="w-4 h-4" />
            Download
            <ChevronDown className="w-4 h-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem
            onClick={handleDownloadToPC}
            className="flex items-center gap-2 cursor-pointer"
          >
            <Monitor className="w-4 h-4" />
            Save to PC
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={handleSaveToServer}
            className="flex items-center gap-2 cursor-pointer"
          >
            <Server className="w-4 h-4" />
            Save to server
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Save Jar Modal */}
      <SaveJarModal
        open={showSaveModal}
        onOpenChange={setShowSaveModal}
        fileUrl={downloadUrl}
        fileName={fileName}
        fileSize={fileSize}
        onComplete={() => {
          // Optional: refresh or show notification
        }}
      />
    </>
  )
}
