'use client'

import { Schedule } from '@/api/server/schedules/getServerSchedules'

interface ScheduleCronRowProps {
  cron: Schedule['cron']
  className?: string
}

export function ScheduleCronRow({ cron, className }: ScheduleCronRowProps) {
  return (
    <div className={`flex gap-3 text-xs ${className || ''}`}>
      <div className="text-center">
        <p className="font-medium">{cron.minute}</p>
        <p className="text-xs text-muted-foreground uppercase">Minute</p>
      </div>
      <div className="text-center">
        <p className="font-medium">{cron.hour}</p>
        <p className="text-xs text-muted-foreground uppercase">Hour</p>
      </div>
      <div className="text-center">
        <p className="font-medium">{cron.dayOfMonth}</p>
        <p className="text-xs text-muted-foreground uppercase">Day (Month)</p>
      </div>
      <div className="text-center">
        <p className="font-medium">{cron.month}</p>
        <p className="text-xs text-muted-foreground uppercase">Month</p>
      </div>
      <div className="text-center">
        <p className="font-medium">{cron.dayOfWeek}</p>
        <p className="text-xs text-muted-foreground uppercase">Day (Week)</p>
      </div>
    </div>
  )
} 