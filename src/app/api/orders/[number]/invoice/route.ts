import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { privateHeaders, problem, resolveOrder } from '../../../../../server/http'

export async function GET(request: Request, context: RouteContext<'/api/orders/[number]/invoice'>) {
  const { number } = await context.params
  const order = resolveOrder(request, number)
  if (order instanceof Response) return order
  if (!order.invoice) return problem(404, 'invoice_not_issued')

  const pdf = await readFile(join(process.cwd(), 'src/server/invoice-demo.pdf'))
  const download = new URL(request.url).searchParams.get('download') === '1'
  return new Response(pdf, {
    headers: {
      ...privateHeaders,
      'Content-Type': 'application/pdf',
      'Content-Disposition':
        (download ? 'attachment' : 'inline') + '; filename="' + order.invoice.filename + '"',
    },
  })
}
