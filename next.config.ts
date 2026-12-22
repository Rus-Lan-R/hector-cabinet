import type { NextConfig } from 'next'

const config: NextConfig = {
  devIndicators: false,
  outputFileTracingIncludes: {
    '/api/orders/*/invoice': ['./src/server/invoice-demo.pdf'],
  },
}

export default config
