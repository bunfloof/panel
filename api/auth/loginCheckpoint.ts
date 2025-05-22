import http from '@/api/http'
import { LoginResponse } from './login'

export default async function loginCheckpoint(
  token: string,
  code: string,
  recoveryToken?: string
): Promise<LoginResponse> {
  try {
    // First fetch CSRF cookie
    await http.get('/sanctum/csrf-cookie')

    const response = await http.post('/auth/login/checkpoint', {
      confirmation_token: token,
      authentication_code: code,
      recovery_token:
        recoveryToken && recoveryToken.length > 0 ? recoveryToken : undefined,
    })

    return {
      complete: response.data.data.complete,
      intended: response.data.data.intended || undefined,
    }
  } catch (error) {
    console.error('Login checkpoint error:', error)
    throw error
  }
}
