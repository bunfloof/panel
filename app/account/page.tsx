'use client'

import { useEffect } from 'react'
import { useUserStore } from '@/stores/userStore'
import AccountDetailsBox from './components/AccountDetailsBox'
import ConfigureTwoFactorBox from './components/ConfigureTwoFactorBox'
import UpdatePasswordBox from './components/UpdatePasswordBox'
import ThemeSettingsBox from './components/ThemeSettingsBox'
import { Loader2 } from 'lucide-react'

export default function AccountPage() {
  const { data: user, loading, fetchUserData } = useUserStore()

  useEffect(() => {
    if (!user) {
      fetchUserData()
    }
  }, [user, fetchUserData])

  if (loading || !user) {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="container mx-auto">
      <div className="space-y-8">
        <AccountDetailsBox />
        <UpdatePasswordBox />
        <ConfigureTwoFactorBox />
        <ThemeSettingsBox />
      </div>
    </div>
  )
}
