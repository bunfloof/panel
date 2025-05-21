'use client'

import { useCallback, useEffect, useState } from 'react'
import { getServerSchedules } from '@/api/server/schedules'
import { useServerStore } from '@/stores/serverStore'
import { toast } from 'sonner'
import { Spinner } from '@/components/ui/spinner'
import { Schedule } from '@/api/server/schedules/getServerSchedules'
import { ScheduleRow } from './components/ScheduleRow'
import { CreateScheduleButton } from './components/CreateScheduleButton'

export default function SchedulesPage() {
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const { server } = useServerStore()

  const fetchSchedules = useCallback(async () => {
    if (!server) return

    try {
      setIsLoading(true)
      const data = await getServerSchedules(server.uuid)
      setSchedules(data)
    } catch (error) {
      console.error(error)
      toast.error('Failed to load schedules')
    } finally {
      setIsLoading(false)
    }
  }, [server])

  useEffect(() => {
    if (server) {
      fetchSchedules()
    }
  }, [server, fetchSchedules])

  const handleUpdateSchedule = useCallback((schedule: Schedule) => {
    setSchedules((current) =>
      current.map((s) => (s.id === schedule.id ? schedule : s))
    )
  }, [])

  const handleDeleteSchedule = useCallback((scheduleId: number) => {
    setSchedules((current) => current.filter((s) => s.id !== scheduleId))
  }, [])

  const handleAddSchedule = useCallback((schedule: Schedule) => {
    setSchedules((current) => [...current, schedule])
  }, [])

  if (!server) {
    return (
      <div className="flex justify-center items-center h-32">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4 space-y-8">
      <h1 className="text-3xl font-bold mb-4">Schedules</h1>
      {isLoading ? (
        <div className="flex justify-center items-center h-32">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          {schedules.length > 0 ? (
            <div className="space-y-2">
              {schedules.map((schedule) => (
                <ScheduleRow
                  key={schedule.id}
                  schedule={schedule}
                  onScheduleUpdate={handleUpdateSchedule}
                  onScheduleDelete={handleDeleteSchedule}
                />
              ))}
            </div>
          ) : (
            <div className="bg-card/50 border rounded-lg p-8 text-center">
              <p className="text-muted-foreground">
                No schedules have been created for this server yet.
              </p>
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <CreateScheduleButton onScheduleCreate={handleAddSchedule} />
          </div>
        </>
      )}
    </div>
  )
}
