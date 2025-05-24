import React from 'react'
import ScheduleDetailsClient from './ScheduleDetailsClient'

// This is a Server Component that can safely use async/await for params
export default async function ScheduleDetailsPage({
  params,
}: {
  params: Promise<{ id: string; scheduleId: string }>
}) {
  // Await params directly since it's a Promise in Next.js 15+
  const { id, scheduleId } = await params

  // Pass unwrapped params to client component
  return (
    <ScheduleDetailsClient serverId={id} scheduleId={parseInt(scheduleId)} />
  )
}
