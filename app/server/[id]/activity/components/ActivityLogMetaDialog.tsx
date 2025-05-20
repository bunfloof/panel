import { useState } from 'react'
import { Clipboard } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'

interface ActivityLogMetaDialogProps {
  properties: Record<string, unknown>
}

export default function ActivityLogMetaDialog({ properties }: ActivityLogMetaDialogProps) {
  const [open, setOpen] = useState(false)
  
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button 
          size="icon" 
          variant="ghost" 
          className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted"
          aria-label="View metadata"
        >
          <Clipboard className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Event Metadata</DialogTitle>
          <DialogDescription>
            Additional information about this activity.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="mt-4 max-h-[60vh]">
          <pre className="bg-muted p-4 rounded-md text-xs font-mono whitespace-pre-wrap overflow-x-auto">
            {JSON.stringify(properties, null, 2)}
          </pre>
        </ScrollArea>
        <DialogFooter className="sm:justify-end">
          <Button 
            type="button" 
            variant="secondary" 
            onClick={() => setOpen(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
} 