'use client'

import { useParams } from 'next/navigation'
import useSWR from 'swr'
import { getModDescription } from '@/api/v1/curseforge'
import ModDescription from './components/ModDescription'

export default function ModDetailPage() {
  const params = useParams()
  const projectId = parseInt(params?.projectId as string)

  // Fetch mod description
  const {
    data: descriptionData,
    error: descriptionError,
    isLoading: descriptionLoading,
  } = useSWR(
    projectId ? ['mod-description', projectId] : null,
    () => getModDescription(projectId),
    { revalidateOnFocus: false }
  )

  const description = descriptionData?.data

  return (
    <ModDescription
      description={description}
      isLoading={descriptionLoading}
      error={descriptionError}
    />
  )
}
