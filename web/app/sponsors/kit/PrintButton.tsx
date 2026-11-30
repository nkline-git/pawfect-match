'use client'

import { Printer } from 'lucide-react'

export default function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="flex items-center gap-2 px-4 py-2 rounded-full bg-white text-sm font-semibold shadow-sm text-gray-800 hover:shadow-md"
    >
      <Printer size={15} /> Print or save as PDF
    </button>
  )
}
