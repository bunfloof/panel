import React from 'react'
import ScheduleDetailsClient from './ScheduleDetailsClient'

// This is a Server Component that can safely use React.use() to unwrap params
export default function ScheduleDetailsPage({
  params
}: {
  params: { id: string; scheduleId: string }
}) {
  // Safely unwrap params for client component
  const unwrappedParams = React.use(Promise.resolve(params))
  
  // Pass unwrapped params to client component
  return (
    <ScheduleDetailsClient 
      serverId={unwrappedParams.id} 
      scheduleId={parseInt(unwrappedParams.scheduleId)} 
    />
  )
}
