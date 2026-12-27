export async function resumeChatInterrupt(
  interruptId: string,
  resume: Record<string, unknown>,
): Promise<void> {
  const response = await fetch(
    `/api/chat/interrupt/${encodeURIComponent(interruptId)}/resume`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(resume),
    },
  )

  let responseBody: unknown
  try {
    responseBody = await response.json()
  } catch {
    responseBody = undefined
  }

  const detail =
    responseBody && typeof responseBody === 'object' && 'detail' in responseBody
      ? responseBody.detail
      : undefined
  if (!response.ok) {
    throw new Error(
      typeof detail === 'string' ? detail : `Could not resolve this interrupt (${response.status}).`,
    )
  }
}
