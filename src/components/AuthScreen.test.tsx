import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { AuthScreen } from './AuthScreen'

describe('AuthScreen email inputs', () => {
  afterEach(() => {
    cleanup()
  })

  it('uses backend validation for the sign-in and recovery email fields', () => {
    render(
      <AuthScreen
        hasUsers
        emailOtpEnabled={false}
        onAuthenticated={() => undefined}
      />,
    )

    const signInEmail = screen.getByLabelText('Email address')
    expect(signInEmail).toHaveAttribute('type', 'text')
    expect(signInEmail).toHaveAttribute('inputmode', 'email')
    expect(signInEmail).toHaveAttribute('autocapitalize', 'none')
    expect(signInEmail).toHaveAttribute('spellcheck', 'false')

    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
    const recoveryEmail = screen.getByLabelText('Account email address')
    expect(recoveryEmail).toHaveAttribute('type', 'text')
    expect(recoveryEmail).toHaveAttribute('inputmode', 'email')
  })

  it('uses backend validation for the signup email field', () => {
    render(
      <AuthScreen
        hasUsers
        emailOtpEnabled={false}
        onAuthenticated={() => undefined}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }))
    const signupEmail = screen.getByLabelText('Email address')
    expect(signupEmail).toHaveAttribute('type', 'text')
    expect(signupEmail).toHaveAttribute('inputmode', 'email')
  })
})
