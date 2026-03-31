'use client'

import Image from 'next/image'
import { AlertTriangle } from 'lucide-react'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import { KopiaBackupTable } from './components/KopiaBackupTable'

export default function KopiaBackupsPage() {
  return (
    <div className="container mx-auto px-4 py-6">
      <KopiaBackupTable />

      {/* Credits Section */}
      {/* <div className="mt-12 py-2">
        <p className="text-center text-sm text-zinc-500 mb-6">
          Thanks to UCLA and Amazon for sponsoring this research project.
        </p>
        <div className="flex items-center justify-center gap-12 flex-wrap">
          <a
            href="https://www.ucla.edu"
            target="_blank"
            rel="noopener noreferrer"
            className="opacity-70 hover:opacity-100 transition-opacity"
          >
            <Image
              src="/app/images/logo_UCLA_blue_boxed.svg"
              alt="UCLA"
              width={120}
              height={56}
              className="h-14 w-auto"
            />
          </a>
          <a
            href="https://aws.amazon.com/s3/"
            target="_blank"
            rel="noopener noreferrer"
            className="opacity-70 hover:opacity-100 transition-opacity"
          >
            <Image
              src="/app/images/amazon-s3-logo-16-7-en.svg"
              alt="Amazon S3"
              width={120}
              height={53}
              className="h-14 w-auto"
            />
          </a>
        </div>
      </div> */}
    </div>
  )
}
