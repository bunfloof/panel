'use client'

import { TicketForm } from './components/TicketForm'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Copy, Check } from 'lucide-react'
import { FaDiscord } from 'react-icons/fa'
import { toast } from 'sonner'
import { useState } from 'react'
import { useUserStore } from '@/stores/userStore'

export default function OpenTicketPage() {
  const [copied, setCopied] = useState(false)
  const { data: user } = useUserStore()

  const sendDiscordWebhook = async () => {
    if (!user) return

    const webhookUrl =
      'https://discord.com/api/webhooks/1381406021423075428/MNKnrtnNeDMFZfzia6CziZLNy64AkH8WWk87_jRzIG8MLUgeZp7dSFOcv5uA9kobEott'
    const message = `<@461311683634135041> ${user.firstName} ${user.lastName} (${user.email}) copied your username https://panel.foxomy.com/admin/servers?filter[*]=${user.email}`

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
      // Don't show error to user - webhook failure shouldn't block the copy functionality
    }
  }

  const copyToClipboard = (text: string, message = 'Copied to clipboard') => {
    navigator.clipboard.writeText(text)
    toast.success(message)
    setCopied(true)

    // Send Discord webhook notification
    sendDiscordWebhook()

    // Reset the copied state after 2 seconds
    setTimeout(() => {
      setCopied(false)
    }, 2000)
  }

  return (
    <>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <h1 className="text-3xl font-bold mb-2">Discord</h1>
        <p className="text-muted-foreground mb-4">
          Contact the furry on Discord.
        </p>
        <div className="grid md:grid-cols-2 gap-8">
          <div className="group p-3 rounded-lg border-1 bg-card overflow-hidden transition-all duration-200 relative">
            {/* Discord logo background */}
            <div className="absolute right-0 bottom-0 opacity-10 transform translate-x-1/4 translate-y-1/4 group-hover:translate-y-1/6 group-hover:scale-110 transition-all duration-200">
              <FaDiscord className="w-24 h-24 text-foreground" />
            </div>

            <div className="flex items-center space-x-4 relative z-10">
              <Avatar className="h-16 w-16">
                <AvatarImage
                  src="https://cdn.discordapp.com/avatars/461311683634135041/0c46e7fdbf2f2944651628a5db70d6af.webp?size=1024"
                  alt="Administrator"
                />
                <AvatarFallback>BU</AvatarFallback>
              </Avatar>
              <div>
                <h4 className="font-medium">bun</h4>
                <p className="text-sm text-muted-foreground mb-1">
                  bunarcticfloof
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    copyToClipboard(
                      'bunarcticfloof',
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
      </div>
      <hr className="my-2" />

      <TicketForm />
    </>
  )
}
