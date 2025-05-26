import { redirect } from 'next/navigation'

export default async function ServerPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  redirect(`/server/${id}/console`)
}
