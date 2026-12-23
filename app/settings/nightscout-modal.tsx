/*
 * Built by: Ace (Claude Opus 5.5)
 * Date: 2026-12-23
 *
 * 📡 Settings → "Nightscout (CGM import)". A thin wrapper so the settings section
 * opens as a modal like every other setting. Off until the person turns it on.
 */
"use client"

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Radio } from "lucide-react"
import { NightscoutSettingsSection } from "@/components/nightscout/nightscout-panel"

interface NightscoutModalProps {
  isOpen: boolean
  onClose: () => void
}

export function NightscoutModal({ isOpen, onClose }: NightscoutModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        {/* pr-10: keeps the title and description out from under the corner ✕ button */}
        <DialogHeader className="pr-8">
          {/* icon inline (not flex) so the words can use the full width at big text sizes */}
          <DialogTitle>
            <Radio className="inline h-5 w-5 mr-2 align-[-3px]" aria-hidden="true" />
            Nightscout (CGM import)
          </DialogTitle>
          <DialogDescription>
            Optional, read-only. Copies glucose readings from your own Nightscout site into Command.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2">
          <NightscoutSettingsSection />
        </div>
      </DialogContent>
    </Dialog>
  )
}
