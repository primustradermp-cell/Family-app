import { MemoryThumbnail } from './MemoryThumbnail';

export function MemoryGrid({ memories, thumbnailUrls, onSelectMemory }) {
  return (
    <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 md:grid-cols-4 xl:grid-cols-5">
      {memories.map((memory) => (
        <MemoryThumbnail
          key={memory.id}
          memory={memory}
          thumbnailUrl={thumbnailUrls.get(memory.id)}
          onSelect={onSelectMemory}
        />
      ))}
    </div>
  );
}
