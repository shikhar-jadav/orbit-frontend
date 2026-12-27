import { afterEach, describe, expect, it, vi } from 'vitest'
import { resumeChatInterrupt } from './interruptApi'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('resumeChatInterrupt', () => {
  it('posts once to the dedicated interrupt endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 'resumed' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await resumeChatInterrupt('approval-1', { action: 'approve' })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/chat/interrupt/approval-1/resume',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ action: 'approve' }),
      }),
    )
  })

  it('surfaces backend errors without trying another route', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Approval expired.' }), {
        status: 410,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(resumeChatInterrupt('approval-1', { action: 'approve' })).rejects.toThrow(
      'Approval expired.',
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
