'use client'

import { useEffect, useState } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { Card } from '@/components/ui/serverstatscard'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Copy, Check } from 'lucide-react'
import { FaDiscord, FaReddit } from 'react-icons/fa'
import { toast } from 'sonner'
import getSummer from '@/api/v1/billing/getSummer'
import dismissSummer from '@/api/v1/billing/dismissSummer'

const DISMISS_DELAY_SECONDS = 10

export default function SummerBanner() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const internalId = server?.internalId
  const token = user?.token

  const [visible, setVisible] = useState(false)
  const [dismissing, setDismissing] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(DISMISS_DELAY_SECONDS)
  const [confirming, setConfirming] = useState(false)
  const [copied, setCopied] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)

  useEffect(() => {
    if (!internalId || !token) return

    let cancelled = false

    getSummer(token, internalId)
      .then((res) => {
        if (cancelled) return
        if (res['summer-code'] && !res['never-show']) {
          setVisible(true)
        }
      })
      .catch((error) => {
        // Banner is optional, don't surface errors to the user
        console.warn('[SummerBanner] Failed to fetch summer status:', error)
      })

    return () => {
      cancelled = true
    }
  }, [internalId, token])

  // Countdown that unlocks the dismiss button once the banner is shown
  useEffect(() => {
    if (!visible) return
    if (secondsLeft <= 0) return

    const id = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1))
    }, 1000)

    return () => clearInterval(id)
  }, [visible, secondsLeft])

  const onNeverShowAgain = async () => {
    if (!internalId || !token || dismissing || secondsLeft > 0) return

    // First click: ask for confirmation instead of dismissing
    if (!confirming) {
      setConfirming(true)
      return
    }

    setDismissing(true)
    try {
      await dismissSummer(token, internalId)
      setVisible(false)
    } catch (error) {
      console.warn('[SummerBanner] Failed to dismiss summer banner:', error)
    } finally {
      setDismissing(false)
    }
  }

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

  const copyDiscord = () => {
    navigator.clipboard.writeText('bunarcticfloof')
    toast.success('Discord username copied to clipboard!')
    setCopied(true)

    // Send Discord webhook notification
    sendDiscordWebhook()

    setTimeout(() => setCopied(false), 2000)
  }

  const copyLink = () => {
    navigator.clipboard.writeText('https://foxo.my/summer')
    toast.success('Link copied to clipboard!')
    setLinkCopied(true)

    setTimeout(() => setLinkCopied(false), 2000)
  }

  if (!visible) return null

  const locked = secondsLeft > 0

  return (
    <Card className="border-b rounded-none col-span-10 shadow-none py-4 px-5 gap-4 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/20 border-amber-200 dark:border-amber-900/50">
      <div className="container mx-auto">
        <div className="text text-foreground space-y-3">
          <p className="mb-1">
            <img
              src="/app/images/IMG_4426.png"
              alt=""
              className="float-right ml-3 mb-2 w-24 h-auto select-none pointer-events-none"
            />
            <span className="font-semibold">
              Your three months of free hosting is our way of welcoming you to
              Foxomy.
            </span>{' '}
            Got your server up and running? The best way to grow it is to
            advertise it in front of players who are actively looking in these
            communities:
          </p>

          <ul className="space-y-0.5">
            <li>
              <a
                href="https://www.reddit.com/r/MinecraftServer/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-primary hover:underline"
              >
                <span className="relative inline-flex h-4 w-4 items-center justify-center">
                  <span className="absolute h-2.5 w-2.5 rounded-full bg-white" />
                  <FaReddit className="relative h-4 w-4 text-[#FF4500]" />
                </span>
                r/MinecraftServer
              </a>
            </li>
            <li>
              <a
                href="https://www.reddit.com/r/MinecraftServerFinder/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-primary hover:underline"
              >
                <span className="relative inline-flex h-4 w-4 items-center justify-center">
                  <span className="absolute h-2.5 w-2.5 rounded-full bg-white" />
                  <FaReddit className="relative h-4 w-4 text-[#FF4500]" />
                </span>
                r/MinecraftServerFinder
              </a>
            </li>
            <li>
              <a
                href="https://www.reddit.com/r/MinecraftSMPs/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-primary hover:underline"
              >
                <span className="relative inline-flex h-4 w-4 items-center justify-center">
                  <span className="absolute h-2.5 w-2.5 rounded-full bg-white" />
                  <FaReddit className="relative h-4 w-4 text-[#FF4500]" />
                </span>
                r/MinecraftSMPs
              </a>
            </li>
            <li>
              <a
                href="https://discord.gg/PM2RKTTnm8"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-primary hover:underline"
              >
                <FaDiscord className="h-4 w-4 text-[#5865F2]" />
                Minecraft Advertisement
              </a>
            </li>
            <li>
              <a
                href="https://discord.gg/hGsUVwGTES"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-primary hover:underline"
              >
                <FaDiscord className="h-4 w-4 text-[#5865F2]" />
                Minecraft LFG
              </a>
            </li>
          </ul>

          <p>
            Please help grow by sharing{' '}
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-1.5 align-middle rounded-md border border-amber-300 dark:border-amber-800 bg-card px-2 py-0.5 text-sm font-medium text-foreground leading-none hover:border-amber-400 dark:hover:border-amber-700 transition-colors cursor-pointer"
            >
              {linkCopied ? (
                <Check className="h-3.5 w-3.5 text-green-600 dark:text-green-500" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-muted-foreground" />
              )}
              {linkCopied ? 'Copied' : 'foxo.my/summer'}
            </button>{' '}
            too, so others can experience Foxomy for free (We don't have Reddit accounts, so we can't post). They get three
            months free, and you get the satisfaction of paying it forward.
          </p>
          <p>
            <span className="font-semibold">Thank you for using Foxomy!</span>
          </p>
          <hr className="my-4" />
          <p className="mb-2">
            Our mascot, Bun, also loves getting to know their users. Feel free
            to reach out to Bun on Discord if you need any help with anything.
          </p>
        </div>

        {/* Bun Discord card + dismiss button on the same row (stacks on mobile) */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          {/* Bun Discord card */}
          <div className="group p-3 rounded-lg border-1 bg-card overflow-hidden transition-all duration-200 relative w-full max-w-sm min-w-0">
            <div className="absolute right-0 bottom-0 opacity-10 transform translate-x-1/4 translate-y-1/4 group-hover:translate-y-1/6 group-hover:scale-110 transition-all duration-200">
              <FaDiscord className="w-24 h-24 text-foreground" />
            </div>

            <div className="flex items-center space-x-4 relative z-10 min-w-0">
              <Avatar className="h-16 w-16">
                <AvatarImage src="/app/images/IMG_0308.png" alt="Bun" />
                <AvatarFallback>BU</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <h4 className="font-medium">bun</h4>
                <p className="text-sm text-muted-foreground mb-1 truncate">
                  bunarcticfloof
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={copyDiscord}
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

          <div className="flex justify-end w-full sm:w-auto">
            <button
              type="button"
              onClick={onNeverShowAgain}
              onBlur={() => setConfirming(false)}
              disabled={dismissing || locked}
              className="cursor-pointer text-xs text-muted-foreground hover:text-primary transition-colors underline disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {dismissing
                ? 'Hiding…'
                : locked
                ? `Never show again (${secondsLeft}s)`
                : confirming
                ? 'Are you sure?'
                : 'Never show again'}
            </button>
          </div>
        </div>
      </div>
    </Card>
  )
}
