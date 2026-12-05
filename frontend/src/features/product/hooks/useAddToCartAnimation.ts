// Lucian UX/UI Prompt #051 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#051
import { useEffect, useRef } from 'react';

function useAddToCartAnimation(onAdded: () => void) {
  const stageRef = useRef<HTMLElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const animations = useRef(new Set<Animation>());
  const flights = useRef(new Set<HTMLElement>());
  const reducedMotion = useRef(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      reducedMotion.current = media.matches;
      // Finish in-flight additions immediately if the preference changes.
      if (media.matches) {
        animations.current.forEach((animation) => animation.finish());
      }
    };
    update();
    media.addEventListener('change', update);
    const activeAnimations = animations.current;
    const activeFlights = flights.current;
    return () => {
      media.removeEventListener('change', update);
      activeAnimations.forEach((animation) => animation.cancel());
      activeAnimations.clear();
      activeFlights.forEach((flight) => flight.remove());
      activeFlights.clear();
    };
  }, []);

  function animate(
    element: Element,
    frames: Keyframe[],
    options: KeyframeAnimationOptions,
  ) {
    const animation = element.animate(frames, options);
    animations.current.add(animation);
    const release = () => animations.current.delete(animation);
    animation.addEventListener('finish', release, { once: true });
    animation.addEventListener('cancel', release, { once: true });
    return animation;
  }

  function addToCart() {
    if (!stageRef.current) return;
    const image = imageRef.current?.querySelector('img');
    const cart = document.querySelector<HTMLElement>('[data-cart-animation-target]');
    const land = () => {
      onAdded();
      if (!reducedMotion.current && cart?.isConnected && typeof cart.animate === 'function') {
        animate(
          cart,
          [
            { transform: 'none' },
            { transform: 'rotate(-12deg) scale(1.12)' },
            { transform: 'rotate(8deg)' },
            { transform: 'none' },
          ],
          { duration: 500, easing: 'ease-out' },
        );
        const badge = cart.querySelector('.nexus-count');
        if (badge) animate(
          badge,
          [
            { transform: 'scale(1)' },
            { transform: 'scale(1.45)' },
            { transform: 'scale(1)' },
          ],
          { duration: 400, easing: 'cubic-bezier(.34,1.5,.64,1)' },
        );
      }
    };
    if (
      reducedMotion.current ||
      !image?.naturalWidth ||
      !cart ||
      typeof image.animate !== 'function'
    ) {
      land();
      return;
    }
    const fly = document.createElement('div');
    fly.className = 'u051-fly';
    fly.setAttribute('aria-hidden', 'true');
    const clone = document.createElement('img');
    clone.src = image.currentSrc || image.src;
    clone.alt = '';
    fly.appendChild(clone);
    document.body.appendChild(fly);
    flights.current.add(fly);
    const imageRect = image.getBoundingClientRect();
    const cartRect = cart.getBoundingClientRect();
    const sx = imageRect.left + imageRect.width / 2 - 17;
    const sy = imageRect.top + imageRect.height / 2 - 32;
    const ex = cartRect.left + cartRect.width / 2 - 17;
    const ey = cartRect.top + cartRect.height / 2 - 32;
    const frames = Array.from({ length: 13 }, (_, k) => {
      const t = k / 12;
      const x = sx + (ex - sx) * t;
      const y = sy + (ey - sy) * t - Math.sin(t * Math.PI) * 36;
      return {
        transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${t * 40}deg) scale(${(1.2 - t * 0.85).toFixed(2)})`,
        opacity: t > 0.92 ? 0 : 1,
      };
    });
    animate(fly, frames, {
      duration: 720,
      easing: 'cubic-bezier(.5,0,.3,1)',
    }).onfinish = () => {
      fly.remove();
      flights.current.delete(fly);
      land();
    };
  }

  return { stageRef, imageRef, addToCart };
}

export default useAddToCartAnimation;
