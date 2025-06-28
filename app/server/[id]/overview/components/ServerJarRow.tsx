/* eslint-disable @next/next/no-img-element */
'use client'

import { useState, useEffect, useRef } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import getServerStartup from '@/api/server/startup/getServerStartup'
import updateStartupVariable from '@/api/server/startup/updateStartupVariable'
import { getFileHash, getBuildByHash, getTypes } from '@/api/v1/mcjars'
import type {
  BuildByHashResponse,
  TypesResponse,
  ServerType,
} from '@/api/v1/mcjars'

export default function ServerJarRow() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const [value, setValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isFocused, setIsFocused] = useState(false)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Build detection state
  const [buildDetecting, setBuildDetecting] = useState(false)
  const [buildInfo, setBuildInfo] = useState<BuildByHashResponse | null>(null)
  const [typesData, setTypesData] = useState<TypesResponse | null>(null)
  const [buildError, setBuildError] = useState<string | null>(null)
  const [hasAttemptedDetection, setHasAttemptedDetection] = useState(false)

  // Fetch startup variables using the hook
  const { data: startupData, mutate: mutateStartup } = getServerStartup(
    server?.uuid || ''
  )

  // Find the SERVER_JARFILE variable
  const serverJarVariable = startupData?.variables?.find(
    (variable) => variable.envVariable === 'SERVER_JARFILE'
  )

  // Initialize value when startup data becomes available
  useEffect(() => {
    if (serverJarVariable) {
      setValue(
        serverJarVariable.serverValue || serverJarVariable.defaultValue || ''
      )
    }
  }, [serverJarVariable])

  // Fetch types data once on mount
  useEffect(() => {
    const fetchTypes = async () => {
      try {
        const types = await getTypes()
        setTypesData(types)
      } catch (error) {
        console.error('Failed to fetch server types:', error)
      }
    }
    fetchTypes()
  }, [])

  // Auto-detect build information when jar file changes
  useEffect(() => {
    const detectBuildInfo = async () => {
      if (!server?.uuid || !user?.token || !value.trim()) {
        setBuildInfo(null)
        setBuildError(null)
        // Don't set hasAttemptedDetection here - we're waiting for data
        return
      }

      try {
        setBuildDetecting(true)
        setBuildError(null)

        // Get file hash
        const fileHashResponse = await getFileHash(
          user.token,
          server.uuid,
          value.trim()
        )

        // Get build by hash
        const buildResponse = await getBuildByHash(fileHashResponse.sha256_hash)
        setBuildInfo(buildResponse)
      } catch (error: unknown) {
        console.error('Failed to detect build info:', error)

        const errorMessage =
          error && typeof error === 'object' && 'message' in error
            ? String((error as { message: unknown }).message)
            : ''

        const errorResponse =
          error && typeof error === 'object' && 'response' in error
            ? (error as { response?: { data?: { errors?: unknown[] } } })
                .response
            : null

        if (
          errorMessage.includes('not found') ||
          (errorResponse?.data?.errors &&
            Array.isArray(errorResponse.data.errors) &&
            errorResponse.data.errors.some((err) =>
              String(err).includes('build not found')
            ))
        ) {
          setBuildError('Unknown server JAR - not found in MCJars database')
        } else {
          setBuildError('Failed to detect server JAR information')
        }
        setBuildInfo(null)
      } finally {
        setBuildDetecting(false)
        setHasAttemptedDetection(true)
      }
    }

    // Only detect if jar file has a value and user is available
    if (value.trim() && server?.uuid && user?.token) {
      // Debounce the detection to avoid too many API calls
      const timeout = setTimeout(detectBuildInfo, 1000)
      return () => clearTimeout(timeout)
    } else if (value.trim() === '') {
      // Only set attempted detection if the value is intentionally empty
      setBuildInfo(null)
      setBuildError(null)
      setHasAttemptedDetection(false)
    }
    // Don't set hasAttemptedDetection if we're just waiting for server/user data
  }, [value, server?.uuid, user?.token])

  // Restore focus after saving if the input was focused before
  useEffect(() => {
    if (!loading && isFocused && inputRef.current) {
      // Use setTimeout to ensure focus happens after React rendering is complete
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus()
        }
      }, 0)
    }
  }, [loading, isFocused])

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  const handleValueChange = (newValue: string) => {
    setValue(newValue)
    setError(null)

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    // Set new timeout to save after 750ms of inactivity
    timeoutRef.current = setTimeout(() => {
      handleSave(newValue)
    }, 750)
  }

  const handleSave = async (newValue: string) => {
    if (!server?.uuid || !serverJarVariable || !newValue.trim()) return

    try {
      setLoading(true)
      setError(null)

      await updateStartupVariable(
        server.uuid,
        'SERVER_JARFILE',
        newValue.trim()
      )

      // Update the cache
      mutateStartup()

      toast.success('Server JAR file updated')
    } catch (error: unknown) {
      console.error(error)

      // Extract detailed error message from the response
      let errorMessage = 'Failed to update server JAR file'

      if (error && typeof error === 'object' && 'response' in error) {
        try {
          const errorResponse = error as {
            response?: {
              data?: {
                errors?: Array<{ detail?: string }>
              }
            }
          }
          const errorData = errorResponse.response?.data
          if (errorData && errorData.errors && errorData.errors.length > 0) {
            const firstError = errorData.errors[0]
            errorMessage = firstError.detail || errorMessage
          }
        } catch {
          // If parsing fails, use a generic message
          const errorObj = error as { message?: string }
          errorMessage = errorObj.message || 'An error occurred while updating'
        }
      }

      setError(errorMessage)
      // Don't reset the value on error - let user fix their mistake
    } finally {
      setLoading(false)
    }
  }

  const handleFocus = () => {
    setIsFocused(true)
  }

  const handleBlur = () => {
    setIsFocused(false)
  }

  // Get server type information
  const getServerTypeInfo = (): ServerType | null => {
    if (!typesData || !buildInfo?.build?.type) return null

    for (const category of Object.values(typesData.types)) {
      if (category[buildInfo.build.type]) {
        return category[buildInfo.build.type]
      }
    }
    return null
  }

  const serverTypeInfo = getServerTypeInfo()

  // Don't render if SERVER_JARFILE variable doesn't exist
  if (!serverJarVariable) {
    return null
  }

  return (
    <tr className="border-b odd:bg-muted/20">
      <th className="p-4 text-left font-medium text-muted-foreground w-1/4">
        Server JAR File
      </th>
      <td className="px-4 relative py-2.5">
        <div className="space-y-2">
          {/* Build Information - shown above input */}
          {value.trim() && (
            <div className="py-2 border p-2 rounded-lg w-fit">
              {buildDetecting || !hasAttemptedDetection ? (
                <div className="flex items-start gap-3">
                  <Skeleton className="w-10 h-10 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-5 w-16" />
                    </div>
                    <Skeleton className="h-3 w-48" />
                  </div>
                </div>
              ) : buildError || !buildInfo ? (
                <div className="flex items-start gap-3 ">
                  {/* Placeholder icon for unknown jar */}
                  <div className="w-10 h-10 bg-muted rounded-lg flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-muted-foreground">
                      ?
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-semibold text-sm text-muted-foreground">
                        {value.trim()}
                      </h4>
                      <Badge variant="outline" className="text-xs">
                        Unknown
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">Unknown jar</p>
                  </div>
                </div>
              ) : buildInfo ? (
                <div className="flex items-start gap-3">
                  {/* Server icon */}
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {serverTypeInfo?.icon ? (
                      <img
                        src={serverTypeInfo.icon}
                        alt={buildInfo.build.type}
                        className="w-full h-full object-contain"
                        onError={(e) => {
                          // Fallback to placeholder if image fails to load
                          const target = e.target as HTMLImageElement
                          target.style.display = 'none'
                          const parent = target.parentElement
                          if (parent) {
                            parent.innerHTML = `
                              <div class="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                                <span class="text-sm font-bold text-primary">${buildInfo.build.type.charAt(
                                  0
                                )}</span>
                              </div>
                            `
                          }
                        }}
                      />
                    ) : (
                      <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                        <span className="text-sm font-bold text-primary">
                          {buildInfo.build.type.charAt(0)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-semibold text-sm">
                        {buildInfo.build.name}
                      </h4>
                      <Badge variant="secondary" className="text-xs">
                        {buildInfo.build.type}
                      </Badge>
                      {buildInfo.build.experimental && (
                        <Badge variant="destructive" className="text-xs">
                          Experimental
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mb-1">
                      <span>Version: {buildInfo.build.versionId}</span>
                      {buildInfo.build.projectVersionId && (
                        <span>Project: {buildInfo.build.projectVersionId}</span>
                      )}
                    </div>

                    {serverTypeInfo?.description && (
                      <p className="text-xs text-muted-foreground">
                        {serverTypeInfo.description}
                      </p>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          )}

          <div className="flex items-center gap-2">
            <Input
              ref={inputRef}
              value={value}
              onChange={(e) => handleValueChange(e.target.value)}
              onFocus={handleFocus}
              onBlur={handleBlur}
              disabled={loading}
              className="flex-1 pr-8"
              placeholder={serverJarVariable.defaultValue || 'server.jar'}
            />
            {loading && (
              <div className="absolute right-6 top-1/2 -translate-y-1/2">
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              </div>
            )}
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
      </td>
      <td className="p-4 w-8"></td>
    </tr>
  )
}
