import AsyncImage from '../AsyncImage/AsyncImage';
import './thumbnail.css';

export interface ThumbnailProps {
  /** Image URL, or null when the record has no image available. */
  src: string | null | undefined;
  alt: string;
  className?: string;
}

/**
 * Fixed-size product thumbnail shared by order and auction lists.
 *
 * The box keeps its dimensions in every state (missing image, load error, loading) so rows
 * never reflow. A failed load is not retried on re-render: the component keeps a local
 * failure flag instead of letting the browser hammer a dead URL.
 */
export default function Thumbnail({ src, alt, className = '' }: ThumbnailProps) {
  return (
    <AsyncImage
      className={`nx-thumb ${className}`.trim()}
      imageClassName="nx-thumb__image"
      src={src}
      alt={alt}
      loading="lazy"
      objectFit="cover"
      fallback={<span className="nx-thumb__placeholder"><i className="bi bi-image" aria-hidden="true" /></span>}
    />
  );
}
