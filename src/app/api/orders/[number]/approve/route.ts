import { z } from 'zod'
import { privateHeaders, problem } from '../../../../../server/http'
import { findOrder } from '../../../../../server/orders'

const approval = z.strictObject({ revision: z.string().min(1) })

export async function POST(request: Request, context: RouteContext<'/api/orders/[number]/approve'>) {
  const { number } = await context.params
  const proposal = findOrder(number, 'review')
  if (!proposal) return problem(404, 'order_not_found')

  const payload = approval.safeParse(await request.json().catch(() => null))
  if (!payload.success) return problem(400, 'invalid_approval')
  if (payload.data.revision !== proposal.revision) return problem(409, 'proposal_changed')

  return Response.json(findOrder(number, 'approved'), { headers: privateHeaders })
}
