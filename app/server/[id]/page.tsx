import { redirect } from 'next/navigation'

export default function ServerPage({ params }: { params: { id: string } }) {
  redirect(`/server/${params.id}/console`)
}
