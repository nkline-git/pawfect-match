import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Contact us',
  description: 'Questions, privacy requests, or a problem with a pet listing — send the Pawfect Match team a message.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
