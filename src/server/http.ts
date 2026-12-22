import { stageSchema } from '../order'
import { findOrder } from './orders'

export const privateHeaders = { 'Cache-Control': 'private, no-store' }

export function problem(status: number, error: string) {
  return Response.json({ error }, { status, headers: privateHeaders })
}

export function resolveOrder(request: Request, number: string) {
  const value = new URL(request.url).searchParams.get('stage') ?? 'matching'
  const stage = stageSchema.safeParse(value)
  if (!stage.success) return problem(400, 'invalid_stage')
  return findOrder(number, stage.data) ?? problem(404, 'order_not_found')
}
