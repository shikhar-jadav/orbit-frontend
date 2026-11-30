import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { HumanInTheLoopCard } from './HumanInTheLoopCard'
import type { HITLCardRequest } from './types'

const approvalRequest: HITLCardRequest = {
  id: 'approval-1',
  is_approval: true,
  questions: [
    {
      question: 'Approve this action?',
      options: [],
    },
  ],
}

describe('HumanInTheLoopCard keyboard shortcuts', () => {
  afterEach(() => {
    cleanup()
  })

  it('does not submit an approval while the user is typing in another input', () => {
    const onSubmit = vi.fn()
    render(
      <>
        <input aria-label="Chat message" />
        <HumanInTheLoopCard request={approvalRequest} onSubmit={onSubmit} />
      </>,
    )

    const chatInput = screen.getByRole('textbox', { name: 'Chat message' })
    fireEvent.keyDown(chatInput, { key: '1' })
    fireEvent.keyDown(chatInput, { key: 'Enter' })

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('keeps numeric shortcuts available when focus is outside editable controls', () => {
    const onSubmit = vi.fn()
    render(<HumanInTheLoopCard request={approvalRequest} onSubmit={onSubmit} />)

    fireEvent.keyDown(window, { key: '1' })

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: 'approval-1',
        isApproval: true,
        selectedTitles: ['Allow once (Recommended)'],
      }),
    )
  })
})
