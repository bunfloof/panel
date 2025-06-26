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
      {/* Advertising Restrictions Card */}
      <div className="bg-white dark:bg-card rounded-lg border p-4 md:col-span-2 lg:col-span-1">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Foxomy is restricted in many places due to regulations set by third
            party hosting companies. If you advertise your Minecraft server, you
            may risk getting banned from that platform or harassed by them.
          </p>
          <div className="space-y-2">
            <Gallery
              options={{
                tapAction: 'zoom-or-close',
                doubleTapAction: 'zoom',
                clickToCloseNonZoomable: false,
                maxZoomLevel: 4,
                secondaryZoomLevel: 2,
                initialZoomLevel: 'fit',
                wheelToZoom: true,
                pinchToClose: false,
                closeOnVerticalDrag: true,
                bgOpacity: 0.8,
                spacing: 0.12,
                allowPanToNext: false,
                returnFocus: false,
                trapFocus: false,
                showAnimationDuration: 300,
                hideAnimationDuration: 200,
              }}
            >
              <ul className="space-y-2 text-[0.82rem] text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className=" mt-0.5">•</span>
                  <div>
                    <span className="font-medium">r/minecraftserver</span> - Ban
                    imposed by STEL Hosting.{' '}
                    <a
                      href="https://www.reddit.com/r/MinecraftServer/comments/1cwqknk/comment/l9vik5m"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-500 hover:underline"
                    >
                      See post{' '}
                    </a>
                    <Item
                      original="/app/images/strafe.png"
                      thumbnail="/app/images/strafe.png"
                      width="724"
                      height="84"
                      alt="STEL Hosting anti-competitive behavior"
                    >
                      {({ ref, open }) => (
                        <span>
                          (
                          <span
                            ref={ref as React.Ref<HTMLSpanElement>}
                            onClick={open}
                            className="text-blue-500 hover:underline cursor-pointer"
                          >
                            Case 1
                          </span>
                          )
                        </span>
                      )}
                    </Item>
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <span className=" mt-0.5">•</span>
                  <div>
                    <span className="font-medium">Old Admincraft Discord</span>{' '}
                    - SpringRacks Hosting stalking{' '}
                    <Item
                      original="/app/images/enucx.png"
                      thumbnail="/app/images/enucx.png"
                      width="720"
                      height="382"
                      alt="SpringRacks Hosting harassment case"
                    >
                      {({ ref, open }) => (
                        <span>
                          (
                          <span
                            ref={ref as React.Ref<HTMLSpanElement>}
                            onClick={open}
                            className="text-blue-500 hover:underline cursor-pointer"
                          >
                            Case 1
                          </span>
                        </span>
                      )}
                    </Item>
                    <Item
                      original="/app/images/springracks.png"
                      thumbnail="/app/images/springracks.png"
                      width="638"
                      height="255"
                      alt="SpringRacks Hosting harassment case 2"
                    >
                      {({ ref, open }) => (
                        <span>
                          ,{' '}
                          <span
                            ref={ref as React.Ref<HTMLSpanElement>}
                            onClick={open}
                            className="text-blue-500 hover:underline cursor-pointer"
                          >
                            Case 2
                          </span>
                          )
                        </span>
                      )}
                    </Item>
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <span className=" mt-0.5">•</span>
                  <div>
                    <span className="font-medium">Foxomy Discord</span> -
                    Unsolicited advertisements from many third party hosting
                    providers.{' '}
                    <a
                      href="https://discord.com/invite/uQkn7vVqj6"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-500 hover:underline"
                    >
                      Join
                    </a>{' '}
                    at your own risk.
                  </div>
                </li>
              </ul>
            </Gallery>
          </div>
          <p className="text-sm text-muted-foreground">
            Please be safe out there.
          </p>
        </div>
      </div>
    </div>
  )
}
