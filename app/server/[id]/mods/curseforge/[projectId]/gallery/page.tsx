'use client'

import { useParams } from 'next/navigation'
import useSWR from 'swr'
import { getMod } from '@/api/v1/curseforge'
import ModGallery from '../components/ModGallery'

export default function ModGalleryPage() {
  const params = useParams()
  const projectId = parseInt(params?.projectId as string)

  // Use the same SWR key as the layout to access cached mod data
  const { data: modData } = useSWR(
    projectId ? ['mod-details', projectId] : null,
    () => getMod(projectId),
    {
      revalidateOnFocus: false,
      // Don't show loading state since layout handles it
      fallbackData: undefined,
    }
  )

  const mod = modData?.data

  // If no mod data is available, just return empty div since layout will handle error states
  if (!mod) {
    return <div></div>
  }

  return <ModGallery screenshots={mod.screenshots} />
}
