import { useState, useCallback, useRef } from 'react'
import ReCAPTCHA from 'react-google-recaptcha'
import { recaptchaConfig } from '@/config/recaptcha'

export function useRecaptcha() {
  const [token, setToken] = useState<string>('')
  const recaptchaRef = useRef<ReCAPTCHA>(null)

  const execute = useCallback(async (): Promise<string> => {
    if (!recaptchaConfig.enabled) return ''

    try {
      if (recaptchaRef.current) {
        const token = await recaptchaRef.current.executeAsync()
        if (token) {
          setToken(token)
          return token
        }
      }
      return ''
    } catch (error) {
      console.error('Recaptcha error:', error)
      return ''
    }
  }, [])

  const reset = useCallback(() => {
    if (recaptchaRef.current) {
      recaptchaRef.current.reset()
      setToken('')
    }
  }, [])

  return {
    token,
    recaptchaRef,
    execute,
    reset,
    enabled: recaptchaConfig.enabled,
    siteKey: recaptchaConfig.siteKey,
  }
}
