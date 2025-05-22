import http from '@/api/http'

export interface PasswordResetData {
  token: string
  password: string
  passwordConfirmation: string
}

export interface PasswordResetResponse {
  redirectTo?: string | null
  sendToLogin: boolean
}

export default async function performPasswordReset(
  email: string,
  data: PasswordResetData
): Promise<PasswordResetResponse> {
  try {
    // First fetch CSRF cookie
    await http.get('/sanctum/csrf-cookie')

    const response = await http.post('/auth/password/reset', {
      email,
      token: data.token,
      password: data.password,
      password_confirmation: data.passwordConfirmation,
    })

    return {
      redirectTo: response.data.redirect_to || null,
      sendToLogin: response.data.send_to_login,
    }
  } catch (error) {
    console.error('Password reset error:', error)
    throw error
  }
}
