'use client'

import { useState } from 'react'
import { useSubusersStore } from '@/stores/subusersStore'
import { Button } from '@/components/ui/button'
import { PlusIcon } from 'lucide-react'
import { EditSubuserModal } from './EditSubuserModal'

export function AddSubuserButton() {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const { appendSubuser } = useSubusersStore()

  return (
    <>
      <Button onClick={() => setIsModalOpen(true)} className="w-full sm:w-auto">
        <PlusIcon className="h-4 w-4 mr-2" />
        Add User
      </Button>

      <EditSubuserModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreated={(newSubuser) => {
          appendSubuser(newSubuser)
          setIsModalOpen(false)
        }}
      />
    </>
  )
}
