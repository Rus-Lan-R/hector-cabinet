import type { NextConfig } from 'next'

const config: NextConfig = {
  devIndicators: false,
  output: process.env.NEXT_STANDALONE === '1' ? 'standalone' : undefined,
  poweredByHeader: false,
  outputFileTracingIncludes: {
    '/api/orders/*/invoice': ['./src/server/invoice-demo.pdf'],
  },
}

export default config
