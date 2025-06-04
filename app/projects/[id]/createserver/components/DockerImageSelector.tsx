'use client'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface DockerImageSelectorProps {
  dockerImages: Record<string, string>
  selectedImage: string
  onSelectImage: (image: string) => void
  selectedNestId: number
}

export function DockerImageSelector({
  dockerImages,
  selectedImage,
  onSelectImage,
  selectedNestId,
}: DockerImageSelectorProps) {
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-medium">Docker Image</h2>
      <Select value={selectedImage} onValueChange={onSelectImage}>
        <SelectTrigger>
          <SelectValue placeholder="Select Docker image" />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(dockerImages).map(([name, image]) => (
            <SelectItem key={image} value={image}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selectedNestId === 1 && (
        <div className="text-sm text-muted-foreground">
          <p>
            Please select the correct Java version for your server:
            <br />
            <span>
              Java 8 = Minecraft/Forge/Fabric version 1.16 and below
            </span>
            <br />
            <span>
              Java 11 = Minecraft/Paper/Vanilla version 1.16 and below
            </span>
            <br />
            <span>
              Java 17 = Minecraft/Vanilla/Forge/Fabric version 1.18 and above
            </span>
            <br />
            <span>
              Java 21 = Minecraft/Vanilla/Forge/Fabric version 1.20.5 and above
            </span>
          </p>
        </div>
      )}
    </div>
  )
}
