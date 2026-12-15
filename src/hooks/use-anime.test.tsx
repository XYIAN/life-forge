import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  animePresets,
  chainAnimations,
  createStaggerAnimation,
  runAnimation,
  toAnimeParams,
  useAnime,
} from './use-anime';

const animation = {
  play: vi.fn(),
  pause: vi.fn(),
  restart: vi.fn(),
  reverse: vi.fn(),
  seek: vi.fn(),
};
const timeline = { ...animation, add: vi.fn() };
const animate = vi.fn<(...args: unknown[]) => typeof animation>(() => animation);
const createTimeline = vi.fn(() => timeline);

// The real package has no default export. Mocking the same shape means a
// regression to the v3 call style (calling the default export) fails here.
vi.mock('animejs', () => ({
  animate: (...args: unknown[]) => animate(...args),
  createTimeline: () => createTimeline(),
}));

const setReducedMotion = (reduce: boolean) => {
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: reduce }) as unknown as typeof window.matchMedia;
};

beforeEach(() => {
  animate.mockClear();
  createTimeline.mockClear();
  timeline.add.mockClear();
  animation.pause.mockClear();
  setReducedMotion(false);
});

describe('toAnimeParams', () => {
  it('renames v3 easing names and drops targets', () => {
    expect(toAnimeParams({ targets: '.a', easing: 'easeOutCubic', opacity: [0, 1] })).toEqual({
      ease: 'outCubic',
      opacity: [0, 1],
    });
    expect(toAnimeParams({ easing: 'easeInOutQuad' }).ease).toBe('inOutQuad');
    expect(toAnimeParams({ easing: 'linear' }).ease).toBe('linear');
  });

  it('maps direction to reversed and alternate', () => {
    expect(toAnimeParams({ direction: 'reverse' })).toEqual({ reversed: true });
    expect(toAnimeParams({ direction: 'alternate' })).toEqual({ alternate: true });
    expect(toAnimeParams({ direction: 'normal' })).toEqual({});
  });
});

describe('runAnimation', () => {
  it('calls the v4 animate(targets, params) export', async () => {
    const el = document.createElement('div');

    const result = await runAnimation({ targets: el, ...animePresets.fadeInUp, duration: 1000 });

    expect(result).toBe(animation);
    expect(animate).toHaveBeenCalledWith(el, {
      opacity: [0, 1],
      translateY: [50, 0],
      duration: 1000,
      ease: 'outCubic',
    });
  });

  it('does nothing when there are no targets', async () => {
    expect(await runAnimation({ targets: '' })).toBeNull();
    expect(await runAnimation({ targets: [] })).toBeNull();
    expect(animate).not.toHaveBeenCalled();
  });

  it('does nothing when the visitor prefers reduced motion', async () => {
    setReducedMotion(true);

    expect(
      await runAnimation({ targets: document.createElement('div'), opacity: [0, 1] })
    ).toBeNull();
    expect(animate).not.toHaveBeenCalled();
  });

  it('passes the stagger delay function through', async () => {
    const cards = [document.createElement('div'), document.createElement('div')];

    await runAnimation(createStaggerAnimation(cards, animePresets.fadeInUp, 150));

    const params = animate.mock.calls[0][1] as {
      delay: (el: HTMLElement, index: number) => number;
    };
    expect(animate.mock.calls[0][0]).toBe(cards);
    expect(params.delay(cards[1], 1)).toBe(150);
  });
});

describe('useAnime', () => {
  it('does not animate on mount when autoplay is false, as the dashboard pages use it', async () => {
    renderHook(() => useAnime({ targets: '', autoplay: false }));
    await Promise.resolve();

    expect(animate).not.toHaveBeenCalled();
  });

  it('keeps add stable across renders so effects that depend on it run once', () => {
    const { result, rerender } = renderHook(() => useAnime({ targets: '', autoplay: false }));
    const first = result.current.add;

    rerender();

    expect(result.current.add).toBe(first);
  });

  it('add starts an animation on the given element', async () => {
    const el = document.createElement('div');
    const { result } = renderHook(() => useAnime({ targets: '', autoplay: false }));

    await result.current.add({ targets: el, ...animePresets.fadeInUp });

    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.calls[0][0]).toBe(el);
  });
});

describe('chainAnimations', () => {
  it('adds each animation to a v4 timeline 200 ms apart', async () => {
    const a = document.createElement('div');
    const b = document.createElement('div');

    await chainAnimations([
      { targets: a, opacity: [0, 1] },
      { targets: b, opacity: [0, 1], easing: 'easeOutBack' },
    ]);

    expect(createTimeline).toHaveBeenCalledTimes(1);
    expect(timeline.add).toHaveBeenNthCalledWith(1, a, { opacity: [0, 1] }, 0);
    expect(timeline.add).toHaveBeenNthCalledWith(2, b, { opacity: [0, 1], ease: 'outBack' }, 200);
  });
});
