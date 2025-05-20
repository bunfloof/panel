'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Schedule } from '@/api/server/schedules/getServerSchedules'
import { PlusIcon } from 'lucide-react'
import { ScheduleModal } from './ScheduleModal'

interface CreateScheduleButtonProps {
  onScheduleCreate: (schedule: Schedule) => void
}

export function CreateScheduleButton({ onScheduleCreate }: CreateScheduleButtonProps) {
  const [showModal, setShowModal] = useState(false)

  return (
    <>
      <Button onClick={() => setShowModal(true)}>
        <PlusIcon className="h-4 w-4 mr-2" />
        Create Schedule
      </Button>
      
      <ScheduleModal
        open={showModal}
        onOpenChange={setShowModal}
        onScheduleSaved={onScheduleCreate}
      />
    </>
  )
} 