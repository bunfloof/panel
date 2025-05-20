'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Schedule } from '@/api/server/schedules/getServerSchedules'
import { PlusIcon } from 'lucide-react'
import { TaskModal } from './TaskModal'

interface CreateTaskButtonProps {
  schedule: Schedule
  onTaskSaved: (schedule: Schedule) => void
}

export function CreateTaskButton({ schedule, onTaskSaved }: CreateTaskButtonProps) {
  const [showModal, setShowModal] = useState(false)

  return (
    <>
      <Button
        variant="default"
        size="sm"
        onClick={() => setShowModal(true)}
      >
        <PlusIcon className="h-4 w-4 mr-2" />
        New Task
      </Button>
      
      <TaskModal
        schedule={schedule}
        open={showModal}
        onOpenChange={setShowModal}
        onTaskSaved={onTaskSaved}
      />
    </>
  )
} 