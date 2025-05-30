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
}

export function DockerImageSelector({
  dockerImages,
  selectedImage,
  onSelectImage,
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
    </div>
  )
}
