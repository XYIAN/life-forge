import { useCallback, useEffect, useMemo, useRef } from 'react';

// anime.js v4 has no default export: it exports animate(targets, params) and
// createTimeline(). This hook keeps the v3-style options the pages already pass
// ({ targets, easing, ... }) and translates them at the call site.
type AnimeModule = typeof import('animejs');

let animeModule: Promise<AnimeModule> | null = null;

// Loaded on first use so anime.js stays out of the initial bundle.
const loadAnime = (): Promise<AnimeModule> => {
  if (!animeModule) {
    animeModule = import('animejs');
  }
  return animeModule;
};

type AnimeTargets = string | HTMLElement | HTMLElement[];

export interface AnimeInstance {
  play: () => unknown;
  pause: () => unknown;
  restart: () => unknown;
  reverse: () => unknown;
  seek: (time: number) => unknown;
}

export interface AnimeTimeline extends AnimeInstance {
  add: (animation: AnimeOptions, offset?: number) => AnimeTimeline;
}

export interface AnimeOptions {
  targets: AnimeTargets;
  duration?: number;
  delay?: number | ((el: HTMLElement, index: number) => number);
  easing?: string;
  direction?: 'normal' | 'reverse' | 'alternate';
  loop?: boolean | number;
  autoplay?: boolean;
  onComplete?: (anim: AnimeInstance) => void;
  onUpdate?: (anim: AnimeInstance) => void;
  onBegin?: (anim: AnimeInstance) => void;
  // Animated properties, for example opacity or translateY.
  [property: string]: unknown;
}

interface UseAnimeReturn {
  play: () => Promise<void>;
  pause: () => Promise<void>;
  restart: () => Promise<void>;
  reverse: () => Promise<void>;
  seek: (time: number) => Promise<void>;
  timeline: () => Promise<AnimeTimeline>;
  add: (params: AnimeOptions) => Promise<AnimeInstance | null>;
}

const hasTargets = (targets: AnimeTargets | undefined): targets is AnimeTargets =>
  Array.isArray(targets) ? targets.length > 0 : Boolean(targets);

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Turns v3-style options into anime.js v4 parameters: `easing: 'easeOutCubic'`
 * becomes `ease: 'outCubic'`, and `direction` becomes `reversed` / `alternate`.
 */
export const toAnimeParams = (options: Partial<AnimeOptions>): Record<string, unknown> => {
  const { targets: _targets, easing, direction, ...params } = options;
  void _targets;

  if (easing) {
    params.ease = easing.replace(/^ease([A-Z])/, (_match, first: string) => first.toLowerCase());
  }
  if (direction === 'reverse') {
    params.reversed = true;
  }
  if (direction === 'alternate') {
    params.alternate = true;
  }

  return params;
};

/**
 * Starts an animation. Resolves to null, without touching the elements, when
 * there is nothing to animate or the visitor asked for reduced motion.
 */
export const runAnimation = async (options: AnimeOptions): Promise<AnimeInstance | null> => {
  if (!hasTargets(options.targets) || prefersReducedMotion()) {
    return null;
  }

  const { animate } = await loadAnime();
  const run = animate as unknown as (
    targets: AnimeTargets,
    params: Record<string, unknown>
  ) => AnimeInstance;

  return run(options.targets, toAnimeParams(options));
};

const wrapTimeline = (timeline: unknown): AnimeTimeline => {
  const inner = timeline as AnimeInstance & {
    add: (targets: AnimeTargets, params: Record<string, unknown>, position?: number) => unknown;
  };

  const wrapped: AnimeTimeline = {
    play: () => inner.play(),
    pause: () => inner.pause(),
    restart: () => inner.restart(),
    reverse: () => inner.reverse(),
    seek: (time: number) => inner.seek(time),
    add: (animation: AnimeOptions, offset?: number) => {
      if (hasTargets(animation.targets)) {
        inner.add(animation.targets, toAnimeParams(animation), offset);
      }
      return wrapped;
    },
  };

  return wrapped;
};

export const useAnime = (options: AnimeOptions): UseAnimeReturn => {
  const animationRef = useRef<AnimeInstance | null>(null);
  // Callers pass a new options object on every render. Keep the latest one in a
  // ref so the functions returned below stay stable and are safe as effect
  // dependencies.
  const optionsRef = useRef(options);

  useEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    let cancelled = false;

    if (optionsRef.current.autoplay !== false) {
      runAnimation(optionsRef.current).then(animation => {
        if (cancelled) {
          animation?.pause();
        } else {
          animationRef.current = animation;
        }
      });
    }

    return () => {
      cancelled = true;
      animationRef.current?.pause();
      animationRef.current = null;
    };
  }, []);

  const ensureAnimation = useCallback(async (): Promise<AnimeInstance | null> => {
    if (!animationRef.current) {
      animationRef.current = await runAnimation({ ...optionsRef.current, autoplay: false });
    }
    return animationRef.current;
  }, []);

  const play = useCallback(async () => {
    (await ensureAnimation())?.play();
  }, [ensureAnimation]);

  const pause = useCallback(async () => {
    (await ensureAnimation())?.pause();
  }, [ensureAnimation]);

  const restart = useCallback(async () => {
    (await ensureAnimation())?.restart();
  }, [ensureAnimation]);

  const reverse = useCallback(async () => {
    (await ensureAnimation())?.reverse();
  }, [ensureAnimation]);

  const seek = useCallback(
    async (time: number) => {
      (await ensureAnimation())?.seek(time);
    },
    [ensureAnimation]
  );

  const timeline = useCallback(() => createTimeline(), []);

  const add = useCallback((newOptions: AnimeOptions) => runAnimation(newOptions), []);

  return useMemo(
    () => ({ play, pause, restart, reverse, seek, timeline, add }),
    [play, pause, restart, reverse, seek, timeline, add]
  );
};

// Predefined animation presets
export const animePresets = {
  fadeIn: {
    opacity: [0, 1],
    translateY: [30, 0],
    duration: 800,
    easing: 'easeOutCubic',
  },
  fadeInUp: {
    opacity: [0, 1],
    translateY: [50, 0],
    duration: 1000,
    easing: 'easeOutCubic',
  },
  fadeInDown: {
    opacity: [0, 1],
    translateY: [-50, 0],
    duration: 1000,
    easing: 'easeOutCubic',
  },
  fadeInLeft: {
    opacity: [0, 1],
    translateX: [-50, 0],
    duration: 1000,
    easing: 'easeOutCubic',
  },
  fadeInRight: {
    opacity: [0, 1],
    translateX: [50, 0],
    duration: 1000,
    easing: 'easeOutCubic',
  },
  scaleIn: {
    scale: [0, 1],
    opacity: [0, 1],
    duration: 600,
    easing: 'easeOutBack',
  },
  bounceIn: {
    scale: [0, 1.2, 1],
    opacity: [0, 1],
    duration: 800,
    easing: 'easeOutBounce',
  },
  slideInUp: {
    translateY: [100, 0],
    opacity: [0, 1],
    duration: 800,
    easing: 'easeOutCubic',
  },
  slideInDown: {
    translateY: [-100, 0],
    opacity: [0, 1],
    duration: 800,
    easing: 'easeOutCubic',
  },
  slideInLeft: {
    translateX: [-100, 0],
    opacity: [0, 1],
    duration: 800,
    easing: 'easeOutCubic',
  },
  slideInRight: {
    translateX: [100, 0],
    opacity: [0, 1],
    duration: 800,
    easing: 'easeOutCubic',
  },
  rotateIn: {
    rotate: [-180, 0],
    scale: [0, 1],
    opacity: [0, 1],
    duration: 800,
    easing: 'easeOutCubic',
  },
  flipInX: {
    rotateX: [90, 0],
    opacity: [0, 1],
    duration: 800,
    easing: 'easeOutCubic',
  },
  flipInY: {
    rotateY: [90, 0],
    opacity: [0, 1],
    duration: 800,
    easing: 'easeOutCubic',
  },
  zoomIn: {
    scale: [0.3, 1],
    opacity: [0, 1],
    duration: 600,
    easing: 'easeOutCubic',
  },
  pulse: {
    scale: [1, 1.05, 1],
    duration: 1000,
    easing: 'easeInOutQuad',
    loop: true,
  },
  shake: {
    translateX: [0, -10, 10, -10, 10, 0],
    duration: 500,
    easing: 'easeInOutQuad',
  },
  wobble: {
    rotate: [0, -3, 3, -3, 3, 0],
    duration: 1000,
    easing: 'easeInOutQuad',
  },
  swing: {
    rotate: [0, 15, -10, 5, -5, 0],
    duration: 1000,
    easing: 'easeInOutQuad',
  },
  tada: {
    scale: [1, 0.9, 0.9, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1],
    rotate: [0, -3, -3, -3, 3, -3, 3, -3, 3, 3, 0],
    duration: 1000,
    easing: 'easeInOutQuad',
  },
  heartBeat: {
    scale: [1, 1.3, 1],
    duration: 1000,
    easing: 'easeInOutQuad',
    loop: true,
  },
  rubberBand: {
    scale: [1, 1.25, 0.75, 1.15, 0.9, 1.05, 1],
    duration: 1000,
    easing: 'easeInOutQuad',
  },
  lightSpeedIn: {
    translateX: [200, 0],
    skewX: [30, 0],
    opacity: [0, 1],
    duration: 1000,
    easing: 'easeOutCubic',
  },
  lightSpeedOut: {
    translateX: [0, 200],
    skewX: [0, 30],
    opacity: [1, 0],
    duration: 1000,
    easing: 'easeInCubic',
  },
  hinge: {
    rotate: [0, 80, 60, 80, 60, 80, 60],
    translateY: [0, 0, 0, 0, 0, 0, 0],
    opacity: [1, 1, 1, 1, 1, 1, 0],
    duration: 2000,
    easing: 'easeInOutQuad',
  },
  rollIn: {
    translateX: [-100, 0],
    rotate: [-120, 0],
    opacity: [0, 1],
    duration: 1000,
    easing: 'easeOutCubic',
  },
  rollOut: {
    translateX: [0, 100],
    rotate: [0, 120],
    opacity: [1, 0],
    duration: 1000,
    easing: 'easeInCubic',
  },
};

// Stagger animations
export const createStaggerAnimation = (
  targets: AnimeTargets,
  baseAnimation: Record<string, unknown>,
  staggerDelay: number = 100
): AnimeOptions => {
  return {
    targets,
    ...baseAnimation,
    delay: (el: HTMLElement, index: number) => index * staggerDelay,
  };
};

// Timeline animations
export const createTimeline = async (): Promise<AnimeTimeline> => {
  const anime = await loadAnime();
  return wrapTimeline(anime.createTimeline());
};

// Chain animations
export const chainAnimations = async (animations: AnimeOptions[]): Promise<AnimeTimeline> => {
  const timeline = await createTimeline();

  animations.forEach((animation, index) => {
    timeline.add(animation, index * 200);
  });

  return timeline;
};
