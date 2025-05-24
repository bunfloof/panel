'use client'

import PterodactylApi from './components/PterodactylApi'
import DraegonApi from './components/DraegonApi'

export default function ApiPage() {
  return (
    <div className="space-y-6">
      <PterodactylApi />
      <DraegonApi />
    </div>
  )
}
