import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '@fontsource-variable/onest'
import '../styles.css'
import '../responsive.css'
import '../print.css'

export const metadata: Metadata = {
  title: 'Заявка №853933 · Гектор',
  robots: { index: false, follow: false },
  icons: { icon: '/mark.svg' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  )
}
