import Image from "next/image";

interface FigureProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
}

/** `<Figure src="/concepts/sharding/ring.png" alt="…" width={1200} height={600} caption="…" />` in MDX. */
export function Figure({ src, alt, width, height, caption }: FigureProps) {
  return (
    <figure className="mt-4">
      <Image src={src} alt={alt} width={width} height={height} className="rounded-xl border border-border" sizes="(min-width: 1024px) 65ch, 100vw" />
      {caption && <figcaption className="mt-2 text-center text-xs text-fg-muted">{caption}</figcaption>}
    </figure>
  );
}
