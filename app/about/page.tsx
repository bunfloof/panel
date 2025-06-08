import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ExternalLink } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

export default function AboutPage() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      {/* Header Section */}
      <div className="text-center mb-12">
        <div className="flex justify-center mb-6">
          <Image
            src="/app/images/pterodactyl.svg"
            alt="Pterodactyl Logo"
            width={120}
            height={120}
            priority
          />
        </div>
        <h1 className="font-light text-4xl mb-4">About Pterodactyl Panel</h1>
        <div className="text-muted-foreground text-sm mb-4">
          {new Date().getFullYear()} by{' '}
          <a
            className="text-blue-500 hover:text-blue-600 transition-all"
            href="https://pterodactyl.io/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Pterodactyl Software
          </a>
          . All Rights Reserved.
        </div>
      </div>

      {/* About Pterodactyl Section */}
      <div className="mb-12">
        <p className="text-muted-foreground mb-4">
          Pterodactyl® is a free, open-source game server management panel built
          with Rust, NextJS, and Go. Designed with security in mind, Pterodactyl
          provides enterprise-level server management with security and
          scalability in mind, making it perfect for hosting game servers, bots,
          and other applications.
        </p>
      </div>

      {/* Contact Section */}
      <div className="mb-12">
        <h3 className="text-xl font-semibold mb-6">Contact & Support</h3>
        <div className="grid md:grid-cols-2 gap-8">
          <div className="flex items-center space-x-4">
            <Avatar className="h-16 w-16">
              <AvatarImage src="/api/placeholder/64/64" alt="Administrator" />
              <AvatarFallback>ADM</AvatarFallback>
            </Avatar>
            <div>
              <h4 className="font-medium">System Administrator</h4>
              <p className="text-sm text-muted-foreground">
                Panel Management & Support
              </p>
              <p className="text-sm text-blue-500">admin@furweb.local</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <Avatar className="h-16 w-16">
              <AvatarImage src="/api/placeholder/64/64" alt="Developer" />
              <AvatarFallback>DEV</AvatarFallback>
            </Avatar>
            <div>
              <h4 className="font-medium">Developer</h4>
              <p className="text-sm text-muted-foreground">
                Custom Development & Modifications
              </p>
              <p className="text-sm text-blue-500">dev@furweb.local</p>
            </div>
          </div>
        </div>
      </div>

      {/* Open Source Projects */}
      <div className="mb-12">
        <p className="text-sm text-muted-foreground mb-6">
          Our code is open source below:
        </p>

        <div className="space-y-4">
          <Link
            href="https://github.com/pterodactyl/panel"
            className="group block bg-secondary/80 hover:bg-secondary/70 border border-secondary/20 rounded-lg shadow-sm overflow-hidden transition-all duration-200 relative"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="absolute right-0 bottom-0 opacity-10 transform translate-x-1/4 translate-y-1/4 group-hover:translate-y-1/6 group-hover:scale-110 transition-all duration-200">
              <span className="text-6xl">🦕</span>
            </div>
            <div className="p-4 flex items-start relative z-10">
              <div className="flex-grow">
                <h4 className="text-md font-semibold mb-1 text-foreground">
                  pterodactyl/panel
                </h4>
                <p className="text-sm text-foreground/80">
                  Free, open-source game server management panel
                </p>
              </div>
              <ExternalLink className="w-5 h-5 text-foreground/50 group-hover:text-foreground transition-colors duration-200 ml-2 mt-1" />
            </div>
            <div className="h-1 bg-gradient-to-r from-blue-600 to-blue-600/40"></div>
          </Link>

          <Link
            href="https://github.com/pterodactyl/wings"
            className="group block bg-secondary/80 hover:bg-secondary/70 border border-secondary/20 rounded-lg shadow-sm overflow-hidden transition-all duration-200 relative"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="absolute right-0 bottom-0 opacity-10 transform translate-x-1/4 translate-y-1/4 group-hover:translate-y-1/6 group-hover:scale-110 transition-all duration-200">
              <span className="text-6xl">📦</span>
            </div>
            <div className="p-4 flex items-start relative z-10">
              <div className="flex-grow">
                <h4 className="text-md font-semibold mb-1 text-foreground">
                  pterodactyl/wings
                </h4>
                <p className="text-sm text-foreground/80">
                  View the source code on GitHub
                </p>
              </div>
              <ExternalLink className="w-5 h-5 text-foreground/50 group-hover:text-foreground transition-colors duration-200 ml-2 mt-1" />
            </div>
            <div className="h-1 bg-gradient-to-r from-gray-600 to-gray-600/40"></div>
          </Link>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center text-sm text-muted-foreground">
        <p>
          Powered by <strong>Pterodactyl Panel</strong> • Made with ❤️ for the
          gaming community
        </p>
      </div>
    </div>
  )
}
