// Lucian UX/UI Prompt #079 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#079
import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ImgHTMLAttributes, type ReactNode, type SyntheticEvent } from 'react';
import Skeleton from '../Loading/Skeleton';
import '../Loading/loading.css';

export interface AsyncImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt' | 'width' | 'height' | 'loading' | 'fetchPriority'> {
  src: string | null | undefined;
  alt: string;
  width?: number | string;
  height?: number | string;
  aspectRatio?: CSSProperties['aspectRatio'];
  objectFit?: CSSProperties['objectFit'];
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  className?: string;
  imageClassName?: string;
  fallback?: ReactNode;
  reveal?: boolean;
  onLoad?: (event: SyntheticEvent<HTMLImageElement>) => void;
  onError?: (event: SyntheticEvent<HTMLImageElement>) => void;
  onReady?: (image: HTMLImageElement) => void;
}

type ImageState = { key: string; status: 'loading' | 'decoding' | 'ready' | 'failed' | 'absent' };

function keyFor(src: string | null | undefined, srcSet?: string, sizes?: string) { return `${src ?? ''}\u0000${srcSet ?? ''}\u0000${sizes ?? ''}`; }

const AsyncImage = forwardRef<HTMLImageElement, AsyncImageProps>(function AsyncImage({
  src, alt, width, height, aspectRatio, objectFit = 'contain', loading = 'lazy', fetchPriority = 'auto',
  className = '', imageClassName = '', fallback, reveal = false, onLoad, onError, onReady,
  srcSet, sizes, style, ...imageProps
}, forwardedRef) {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const key = keyFor(src, srcSet, sizes);
  const keyRef = useRef(key);
  const requestRef = useRef(0);
  const callbacksRef = useRef({ onLoad, onError, onReady });
  callbacksRef.current = { onLoad, onError, onReady };
  keyRef.current = key;
  const [cachedRevealKey, setCachedRevealKey] = useState<string | null>(null);
  const shouldReveal = reveal && cachedRevealKey !== key;
  const [imageState, setImageState] = useState<ImageState>(() => ({ key, status: src ? 'loading' : 'absent' }));
  const current = imageState.key === key ? imageState.status : src ? 'loading' : 'absent';
  const assignRef = useCallback((image: HTMLImageElement | null) => {
    imageRef.current = image;
    if (typeof forwardedRef === 'function') forwardedRef(image);
    else if (forwardedRef) forwardedRef.current = image;
  }, [forwardedRef]);

  useLayoutEffect(() => {
    const image = imageRef.current;
    // Remove the decorative bloom before paint when this source is already in cache.
    if (reveal && image?.complete && image.naturalWidth > 0) setCachedRevealKey(key);
  }, [key, reveal, src]);

  const finishDecode = useCallback((image: HTMLImageElement, expectedKey: string, expectedRequest: number) => {
    if (expectedKey !== keyRef.current || expectedRequest !== requestRef.current || !image.isConnected) return;
    setImageState({ key: expectedKey, status: 'decoding' });
    const finish = () => {
      if (expectedKey !== keyRef.current || expectedRequest !== requestRef.current || !image.isConnected) return;
      setImageState({ key: expectedKey, status: 'ready' });
      callbacksRef.current.onReady?.(image);
    };
    if (typeof image.decode !== 'function') { finish(); return; }
    image.decode().then(finish, () => {
      // Some browsers reject decode() although the loaded image remains displayable.
      if (image.complete && image.naturalWidth > 0) finish();
      else if (expectedKey === keyRef.current && expectedRequest === requestRef.current) setImageState({ key: expectedKey, status: 'failed' });
    });
  }, []);

  useEffect(() => {
    const request = ++requestRef.current;
    if (!src) { setImageState({ key, status: 'absent' }); return; }
    setImageState({ key, status: 'loading' });
    const image = imageRef.current;
    // Cached images may complete before React attaches the load handler.
    if (image?.complete) {
      if (image.naturalWidth > 0) finishDecode(image, key, request);
      else if (image.currentSrc) setImageState({ key, status: 'failed' });
    }
    return () => { requestRef.current += 1; };
  }, [key, src, finishDecode]);

  const handleLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    if (key !== keyRef.current) return;
    callbacksRef.current.onLoad?.(event);
    finishDecode(event.currentTarget, key, requestRef.current);
  };
  const handleError = (event: SyntheticEvent<HTMLImageElement>) => {
    if (key !== keyRef.current) return;
    callbacksRef.current.onError?.(event);
    requestRef.current += 1;
    setImageState({ key, status: 'failed' });
  };

  const boxStyle: CSSProperties = {
    ...(aspectRatio ? { aspectRatio } : {}),
    ...(width !== undefined ? { width: typeof width === 'number' ? `${width}px` : width } : {}),
    ...(height !== undefined ? { height: typeof height === 'number' ? `${height}px` : height } : {}),
  };
  const mediaStyle: CSSProperties = { objectFit, ...style };
  const hasImage = !!src && current !== 'failed' && current !== 'absent';
  const ready = current === 'ready';
  return <span className={`u079-image ${className}`.trim()} style={boxStyle} data-image-state={current} aria-busy={current === 'loading' || current === 'decoding'}>
    {hasImage && <span className={`u079-image__media-frame${shouldReveal ? ' u079-image__media-frame--reveal' : ''}`}>
      <img {...imageProps} key={key} ref={assignRef} src={src!} srcSet={srcSet} sizes={sizes} alt={alt} width={typeof width === 'number' ? width : undefined} height={typeof height === 'number' ? height : undefined} loading={loading} fetchPriority={fetchPriority} decoding="async" className={`u079-image__media ${imageClassName}`.trim()} style={mediaStyle} onLoad={handleLoad} onError={handleError} />
    </span>}
    {!ready && hasImage && <span className="u079-image__loading" aria-hidden="true"><Skeleton width="100%" height="100%" /></span>}
    {(!src || current === 'failed') && <span className="u079-image__fallback" role="img" aria-label={alt || (!src ? 'Chưa có ảnh' : 'Ảnh không tải được')}>{fallback ?? <><i className="bi bi-image" aria-hidden="true" /><span>{src ? 'Ảnh không tải được' : 'Chưa có ảnh'}</span></>}</span>}
  </span>;
});

export default AsyncImage;
