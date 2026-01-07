'use client'

import { useState } from 'react'
import { BorgBackupTable } from './components/BorgBackupTable'
import { BorgBackupScheduleStatus } from './components/BorgBackupScheduleStatus'
import { BorgBackupScheduleModal } from './components/BorgBackupScheduleModal'

export default function BorgBackupsPage() {
  const [showScheduleModal, setShowScheduleModal] = useState(false)
  const [scheduleRefreshTrigger, setScheduleRefreshTrigger] = useState(0)

  const handleScheduleUpdated = () => {
    setScheduleRefreshTrigger((prev) => prev + 1)
  }

  return (
    <>
      <div className="container mx-auto px-4 py-6">
        <div className="mb-2">
          <h1 className="text-2xl font-bold bg-red-600">DO NOT USE BORG BACKUPS ANYMORE. IT HAS BEEN DEPRECATED. USE BERO BACKUPS INSTEAD. BORG WILL SHUT OFF ON MARCH 6TH, 2026.</h1>
        </div>

        <BorgBackupScheduleStatus
          onEditSchedule={() => setShowScheduleModal(true)}
          refreshTrigger={scheduleRefreshTrigger}
        />
        </div>
        <hr className="my-2" />
              <div className="container mx-auto p-4">
        <BorgBackupTable />

        <BorgBackupScheduleModal
          open={showScheduleModal}
          onOpenChange={setShowScheduleModal}
          onScheduleUpdated={handleScheduleUpdated}
        />
      </div>
    </>
  )
}
