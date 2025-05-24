import { ResetPasswordClient } from './ResetPasswordClient'

// Force dynamic rendering since tokens are generated at runtime
export const dynamic = 'force-dynamic'

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params

  return <ResetPasswordClient token={token} />
}
