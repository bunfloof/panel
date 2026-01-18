'use client'

import { memo, useState, useEffect, useRef } from 'react'
import {
  Minus,
  Plus,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  ExternalLink,
  Palette,
  RotateCcw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  useConsoleSettingsStore,
  ConsoleTheme,
  CONSOLE_THEMES,
  THEME_NAMES,
  ThemeColors,
} from '@/stores/consoleSettingsStore'

// Themed tooltip content component
const ThemedTooltipContent = ({
  children,
  themeColors,
  side = 'bottom',
}: {
  children: React.ReactNode
  themeColors: ThemeColors
  side?: 'top' | 'bottom' | 'left' | 'right'
}) => (
  <TooltipContent
    side={side}
    className="text-xs border"
    style={{
      backgroundColor: themeColors.buttonBg,
      color: themeColors.foreground,
      borderColor: themeColors.border,
    }}
  >
    {children}
  </TooltipContent>
)

interface ConsoleToolbarProps {
  isConnected: boolean
  onPopout?: () => void
  themeColors: ThemeColors
  isPopupWindow?: boolean
  onPreviewTheme?: (theme: ConsoleTheme | null) => void
}

// Connection status indicator
const ConnectionStatus = memo(
  ({
    isConnected,
    themeColors,
  }: {
    isConnected: boolean
    themeColors: ThemeColors
  }) => (
    <div className="flex items-center gap-1.5 px-2">
      <div
        className="h-2 w-2 rounded-full"
        style={{
          backgroundColor: isConnected ? '#22c55e' : '#ef4444',
          boxShadow: isConnected
            ? '0 0 6px rgba(34, 197, 94, 0.5)'
            : '0 0 6px rgba(239, 68, 68, 0.5)',
        }}
      />
      <span
        className="text-xs font-medium"
        style={{ color: themeColors.foreground }}
      >
        {isConnected ? 'Connected' : 'Disconnected'}
      </span>
    </div>
  )
)
ConnectionStatus.displayName = 'ConnectionStatus'

// Theme selector dropdown
const ThemeSelector = memo(
  ({
    theme,
    onThemeChange,
    themeColors,
    onPreviewTheme,
  }: {
    theme: ConsoleTheme
    onThemeChange: (theme: ConsoleTheme) => void
    themeColors: ThemeColors
    onPreviewTheme?: (theme: ConsoleTheme | null) => void
  }) => {
    const [isOpen, setIsOpen] = useState(false)
    // Use ref for synchronous update - prevents preview after click before dropdown closes
    const hasClickedRef = useRef(false)

    // Handle dropdown close - reset preview and click state
    const handleOpenChange = (open: boolean) => {
      setIsOpen(open)
      if (!open) {
        onPreviewTheme?.(null)
        hasClickedRef.current = false
      }
    }

    // Lock previews on pointer down (fires before any mouse events)
    const handlePointerDown = () => {
      hasClickedRef.current = true
      onPreviewTheme?.(null) // Reset preview immediately
    }

    // Handle theme selection
    const handleThemeSelect = (themeKey: ConsoleTheme) => {
      onThemeChange(themeKey)
    }

    // Handle hover preview - only if user hasn't clicked yet
    const handleThemeHover = (themeKey: ConsoleTheme) => {
      if (!hasClickedRef.current) {
        onPreviewTheme?.(themeKey)
      }
    }

    // Handle mouse leave - only reset preview if user hasn't clicked
    const handleMouseLeave = () => {
      if (!hasClickedRef.current) {
        onPreviewTheme?.(null)
      }
    }

    // Scroll to selected theme when dropdown opens
    useEffect(() => {
      if (isOpen) {
        // Small delay to ensure the dropdown is fully rendered in the DOM
        const timeoutId = setTimeout(() => {
          const selectedItem = document.querySelector(
            '[data-theme-selected="true"]'
          )
          if (selectedItem) {
            selectedItem.scrollIntoView({
              block: 'center',
              behavior: 'instant',
            })
          }
        }, 10)
        return () => clearTimeout(timeoutId)
      }
    }, [isOpen])

    // Generate unique class for theme-specific hover styles
    const dropdownStyles = `
      .console-theme-dropdown [data-radix-collection-item]:hover,
      .console-theme-dropdown [data-radix-collection-item]:focus {
        background-color: ${themeColors.selection} !important;
        color: ${themeColors.foreground} !important;
      }
    `

    return (
      <>
        <style>{dropdownStyles}</style>
        <DropdownMenu open={isOpen} onOpenChange={handleOpenChange}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 px-2 text-xs font-medium console-toolbar-btn"
              style={{
                color: themeColors.comment,
              }}
            >
              <Palette className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{THEME_NAMES[theme]}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="w-44 max-h-80 overflow-y-auto console-theme-dropdown"
            style={{
              backgroundColor: themeColors.background,
              borderColor: themeColors.border,
            }}
            onMouseLeave={handleMouseLeave}
          >
            <DropdownMenuLabel
              className="text-xs"
              style={{ color: themeColors.comment }}
            >
              Console Theme
            </DropdownMenuLabel>
            <DropdownMenuSeparator
              style={{ backgroundColor: themeColors.border }}
            />
            {(Object.keys(THEME_NAMES) as ConsoleTheme[]).map((themeKey) => (
              <DropdownMenuItem
                key={themeKey}
                data-theme-selected={theme === themeKey ? 'true' : undefined}
                className="text-xs cursor-pointer"
                style={{
                  color: themeColors.foreground,
                  backgroundColor:
                    theme === themeKey ? themeColors.buttonBg : undefined,
                }}
                onPointerDown={handlePointerDown}
                onSelect={() => handleThemeSelect(themeKey)}
                onMouseEnter={() => handleThemeHover(themeKey)}
              >
                <div className="flex items-center gap-2">
                  <div
                    className="h-3 w-3 rounded-sm border"
                    style={{
                      backgroundColor: CONSOLE_THEMES[themeKey].background,
                      borderColor: CONSOLE_THEMES[themeKey].border,
                    }}
                  />
                  {THEME_NAMES[themeKey]}
                </div>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </>
    )
  }
)
ThemeSelector.displayName = 'ThemeSelector'

// Font size controls
const FontSizeControls = memo(
  ({
    fontSize,
    onDecrease,
    onIncrease,
    themeColors,
  }: {
    fontSize: number
    onDecrease: () => void
    onIncrease: () => void
    themeColors: ThemeColors
  }) => (
    <TooltipProvider delayDuration={300}>
      <div
        className="flex items-center rounded-md border"
        style={{
          backgroundColor: themeColors.buttonBg,
          borderColor: themeColors.border,
        }}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 console-toolbar-btn"
              onClick={onDecrease}
              disabled={fontSize <= 8}
              style={{ color: themeColors.foreground }}
            >
              <Minus className="h-3 w-3" />
            </Button>
          </TooltipTrigger>
          <ThemedTooltipContent themeColors={themeColors}>
            Decrease font size
          </ThemedTooltipContent>
        </Tooltip>

        <span
          className="min-w-[40px] text-center text-xs font-mono"
          style={{ color: themeColors.foreground }}
        >
          {fontSize}px
        </span>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 console-toolbar-btn"
              onClick={onIncrease}
              disabled={fontSize >= 24}
              style={{ color: themeColors.foreground }}
            >
              <Plus className="h-3 w-3" />
            </Button>
          </TooltipTrigger>
          <ThemedTooltipContent themeColors={themeColors}>
            Increase font size
          </ThemedTooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  )
)
FontSizeControls.displayName = 'FontSizeControls'

// Zoom controls
const ZoomControls = memo(
  ({
    zoom,
    onDecrease,
    onIncrease,
    onReset,
    themeColors,
  }: {
    zoom: number
    onDecrease: () => void
    onIncrease: () => void
    onReset: () => void
    themeColors: ThemeColors
  }) => (
    <TooltipProvider delayDuration={300}>
      <div
        className="flex items-center rounded-md border"
        style={{
          backgroundColor: themeColors.buttonBg,
          borderColor: themeColors.border,
        }}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 console-toolbar-btn"
              onClick={onDecrease}
              disabled={zoom <= 50}
              style={{ color: themeColors.foreground }}
            >
              <ZoomOut className="h-3 w-3" />
            </Button>
          </TooltipTrigger>
          <ThemedTooltipContent themeColors={themeColors}>
            Zoom out
          </ThemedTooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              className="min-w-[42px] text-center text-xs font-mono cursor-pointer console-toolbar-btn"
              style={{ color: themeColors.foreground }}
              onClick={onReset}
            >
              {zoom}%
            </button>
          </TooltipTrigger>
          <ThemedTooltipContent themeColors={themeColors}>
            Reset zoom
          </ThemedTooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 console-toolbar-btn"
              onClick={onIncrease}
              disabled={zoom >= 200}
              style={{ color: themeColors.foreground }}
            >
              <ZoomIn className="h-3 w-3" />
            </Button>
          </TooltipTrigger>
          <ThemedTooltipContent themeColors={themeColors}>
            Zoom in
          </ThemedTooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  )
)
ZoomControls.displayName = 'ZoomControls'

// Action buttons (fullscreen, popout)
const ActionButtons = memo(
  ({
    isFullscreen,
    onToggleFullscreen,
    onPopout,
    themeColors,
    isPopupWindow,
  }: {
    isFullscreen: boolean
    onToggleFullscreen: () => void
    onPopout?: () => void
    themeColors: ThemeColors
    isPopupWindow?: boolean
  }) => (
    <TooltipProvider delayDuration={300}>
      <div className="flex items-center gap-1">
        {/* Hide fullscreen toggle in popup window since it's always fullscreen */}
        {!isPopupWindow && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 console-toolbar-btn"
                onClick={onToggleFullscreen}
                style={{ color: themeColors.foreground }}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </Button>
            </TooltipTrigger>
            <ThemedTooltipContent themeColors={themeColors}>
              {isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            </ThemedTooltipContent>
          </Tooltip>
        )}

        {onPopout && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 console-toolbar-btn"
                onClick={onPopout}
                style={{ color: themeColors.foreground }}
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <ThemedTooltipContent themeColors={themeColors}>
              Open in popup window
            </ThemedTooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  )
)
ActionButtons.displayName = 'ActionButtons'

// Main toolbar component
export const ConsoleToolbar = memo(
  ({
    isConnected,
    onPopout,
    themeColors,
    isPopupWindow,
    onPreviewTheme,
  }: ConsoleToolbarProps) => {
    const {
      theme,
      fontSize,
      zoom,
      isFullscreen,
      setTheme,
      increaseFontSize,
      decreaseFontSize,
      increaseZoom,
      decreaseZoom,
      resetZoom,
      toggleFullscreen,
    } = useConsoleSettingsStore()

    // Global styles for themed tooltips (arrow styling), toolbar scrollbar, and button hovers
    const tooltipArrowStyles = `
      [data-slot="tooltip-content"] .fill-primary,
      [data-slot="tooltip-content"] .bg-primary {
        fill: ${themeColors.buttonBg} !important;
        background-color: ${themeColors.buttonBg} !important;
        box-shadow: 1px 1px 0 0 ${themeColors.border} !important;
      }
      .scrollbar-thin::-webkit-scrollbar {
        height: 4px;
      }
      .scrollbar-thin::-webkit-scrollbar-track {
        background: transparent;
      }
      .scrollbar-thin::-webkit-scrollbar-thumb {
        background: ${themeColors.border};
        border-radius: 2px;
      }
      .scrollbar-thin::-webkit-scrollbar-thumb:hover {
        background: ${themeColors.comment};
      }
      .console-toolbar-btn:hover {
        background-color: ${themeColors.buttonHover} !important;
      }
    `

    return (
      <>
        <style>{tooltipArrowStyles}</style>
        <div
          className="flex items-center justify-between px-2 py-1 border-b overflow-x-auto scrollbar-thin"
          style={{
            backgroundColor: themeColors.buttonBg,
            borderColor: themeColors.border,
          }}
        >
          {/* Left side - Connection status & Theme selector */}
          <div className="flex items-center gap-1 flex-shrink-0">
            <ConnectionStatus
              isConnected={isConnected}
              themeColors={themeColors}
            />
            <div
              className="h-4 w-px mx-1"
              style={{ backgroundColor: themeColors.border }}
            />
            <ThemeSelector
              theme={theme}
              onThemeChange={setTheme}
              themeColors={themeColors}
              onPreviewTheme={onPreviewTheme}
            />
          </div>

          {/* Right side - Font size, Zoom, Actions */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <FontSizeControls
              fontSize={fontSize}
              onDecrease={decreaseFontSize}
              onIncrease={increaseFontSize}
              themeColors={themeColors}
            />
            <ZoomControls
              zoom={zoom}
              onDecrease={decreaseZoom}
              onIncrease={increaseZoom}
              onReset={resetZoom}
              themeColors={themeColors}
            />
            <ActionButtons
              isFullscreen={isFullscreen}
              onToggleFullscreen={toggleFullscreen}
              onPopout={onPopout}
              themeColors={themeColors}
              isPopupWindow={isPopupWindow}
            />
          </div>
        </div>
      </>
    )
  }
)
ConsoleToolbar.displayName = 'ConsoleToolbar'
