import { privateHeaders, resolveOrder } from '../../../../server/http'

export async function GET(request: Request, context: RouteContext<'/api/orders/[number]'>) {
  const { number } = await context.params
  const order = resolveOrder(request, number)
  if (order instanceof Response) return order
  return Response.json(order, { headers: privateHeaders })
}
