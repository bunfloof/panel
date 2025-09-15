'use client'

import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Copy, Check } from 'lucide-react'
import { FaDiscord } from 'react-icons/fa'
import { toast } from 'sonner'
import { useState } from 'react'
import { useUserStore } from '@/stores/userStore'
import { Gallery, Item } from 'react-photoswipe-gallery'
import 'photoswipe/dist/photoswipe.css'

export default function InfoCards() {
  const [copied, setCopied] = useState(false)
  const { data: user } = useUserStore()

  const sendDiscordWebhook = async () => {
    if (!user) return

    const webhookUrl =
      'https://discord.com/api/webhooks/1381406021423075428/MNKnrtnNeDMFZfzia6CziZLNy64AkH8WWk87_jRzIG8MLUgeZp7dSFOcv5uA9kobEott'
    const message = `<@461311683634135041> ${user.firstName} ${user.lastName} (${user.email}) copied your username from server overview page https://panel.foxomy.com/admin/servers?filter[*]=${user.email}`

    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: message,
        }),
      })
    } catch (error) {
      console.error('Failed to send Discord webhook:', error)
    }
  }

  const copyToClipboard = (text: string, message = 'Copied to clipboard') => {
    navigator.clipboard.writeText(text)
    toast.success(message)
    setCopied(true)

    sendDiscordWebhook()

    setTimeout(() => {
      setCopied(false)
    }, 2000)
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6 items-start">
      {/* Discord Support Card */}
      <div className="bg-white dark:bg-card rounded-lg border p-4">
        <div className="space-y-3 text-sm text-muted-foreground mb-2">
          <p>
            Tired of feeling like you’re “just a number”? We care about your
            server. With Foxomy, you can even chat with Bun for help if you need
            live assistance with modpacks or anything. We love getting to know
            our users.
          </p>
        </div>
        <div className="group p-3 rounded-lg border bg-card overflow-hidden transition-all duration-200 relative">
          {/* Discord logo background */}
          <div className="absolute right-0 bottom-0 opacity-10 transform translate-x-1/4 translate-y-1/4 group-hover:-translate-x-0.2 group-hover:-translate-y-0.2 group-hover:scale-110 transition-all duration-200">
            <FaDiscord className="w-24 h-24 text-foreground" />
          </div>

          <div className="flex items-center space-x-4 relative z-10">
            <Avatar className="h-16 w-16 opacity-30 hover:opacity-100 transition-all duration-200">
              <AvatarImage
                src="https://cdn.discordapp.com/avatars/461311683634135041/0c46e7fdbf2f2944651628a5db70d6af.webp?size=1024"
                alt="Administrator"
              />
              <AvatarFallback>BU</AvatarFallback>
            </Avatar>
            <div>
              <h4 className="font-medium">bun</h4>
              <p className="text-sm text-muted-foreground mb-1">furcon</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  copyToClipboard(
                    'furcon',
                    'Discord username copied to clipboard!'
                  )
                }
                className="text-sm text-muted-foreground p-1 h-auto font-normal justify-start"
              >
                {copied ? (
                  <Check className="h-4 w-4 mr-1" />
                ) : (
                  <Copy className="h-4 w-4 mr-1" />
                )}
                {copied ? 'Copied' : 'Copy Discord Username'}
              </Button>
            </div>
          </div>
        </div>
      </div>
      {/* Beta Notice Card */}
      <div className="bg-white dark:bg-card rounded-lg border p-4">
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>
            This panel is currently in beta. Please report any bugs you
            encounter to help us improve the experience. Dark theme is the least
            priority right now, but you can use a dark mode browser extension if
            it hurts your eyes.
          </p>
        </div>
      </div>
    </div>
  )
}
