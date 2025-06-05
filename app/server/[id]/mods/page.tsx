import { redirect } from 'next/navigation'

export default function ModsPage({ params }: { params: { id: string } }) {
  redirect(`/server/${params.id}/mods/curseforge`)
}
