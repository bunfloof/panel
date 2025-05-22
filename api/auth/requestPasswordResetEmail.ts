import http from '@/api/http'

export default async function requestPasswordResetEmail(
  email: string,
  recaptchaData?: string
): Promise<string> {
  try {
    // First fetch CSRF cookie
    await http.get('/sanctum/csrf-cookie')

    const response = await http.post('/auth/password', {
      email,
      'g-recaptcha-response': recaptchaData,
    })

    return response.data.status || ''
  } catch (error) {
    console.error('Password reset request error:', error)
    throw error
  }
}
