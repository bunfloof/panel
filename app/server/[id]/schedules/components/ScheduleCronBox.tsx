'use client'

import { useEffect, useState } from 'react'
import cronstrue from 'cronstrue'
import { Schedule } from '@/api/server/schedules/getServerSchedules'

interface ScheduleCronBoxProps {
  title: string
  value: string
  className?: string
  showDescription?: boolean
  allValues?: Schedule['cron']
}

export function ScheduleCronBox({ 
  title, 
  value, 
  className,
  showDescription = false,
  allValues
}: ScheduleCronBoxProps) {
  const [description, setDescription] = useState<string>('')
  
  useEffect(() => {
    if (showDescription && allValues) {
      try {
        const cronExpression = `${allValues.minute} ${allValues.hour} ${allValues.dayOfMonth} ${allValues.month} ${allValues.dayOfWeek}`
        setDescription(cronstrue.toString(cronExpression))
      } catch (error) {
        setDescription('Invalid cron expression' + error)
      }
    }
  }, [showDescription, allValues])

  return (
    <div className={`bg-muted/50 rounded-lg p-3 ${className || ''}`}>
      <p className="text-sm text-muted-foreground">{title}</p>
      <p className="text-xl font-medium">{value}</p>
      {showDescription && description && (
        <p className="text-xs text-muted-foreground mt-2">{description}</p>
      )}
    </div>
  )
} 