import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { plainStringCodec, useStoredState } from './use-stored-state';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('useStoredState', () => {
  it('returns the fallback, then the stored value revived', () => {
    localStorage.setItem('k', JSON.stringify([{ at: '2026-01-02T00:00:00.000Z' }]));
    const { result } = renderHook(() =>
      useStoredState<{ at: Date }[]>('k', [], parsed =>
        (parsed as { at: string }[]).map(item => ({ at: new Date(item.at) }))
      )
    );
    expect(result.current[0][0].at).toBeInstanceOf(Date);
  });

  it('saves on set (value or updater) and shares the value between hooks', () => {
    const a = renderHook(() => useStoredState<number[]>('n', []));
    const b = renderHook(() => useStoredState<number[]>('n', []));
    act(() => a.result.current[1]([1]));
    act(() => a.result.current[1](prev => [...prev, 2]));
    expect(JSON.parse(localStorage.getItem('n')!)).toEqual([1, 2]);
    expect(b.result.current[0]).toEqual([1, 2]);
  });

  it('falls back on invalid JSON instead of throwing', () => {
    localStorage.setItem('bad', '{oops');
    const { result } = renderHook(() => useStoredState<string[]>('bad', ['x']));
    expect(result.current[0]).toEqual(['x']);
  });

  it('keeps bare strings readable with the plain codec (existing theme keys)', () => {
    localStorage.setItem('theme', 'mira');
    const { result } = renderHook(() =>
      useStoredState<string>('theme', 'default', undefined, plainStringCodec)
    );
    expect(result.current[0]).toBe('mira');
    act(() => result.current[1]('nano'));
    expect(localStorage.getItem('theme')).toBe('nano');
  });

  it('keeps an edit on screen when the write fails, then saves again once storage works', () => {
    const { result } = renderHook(() => useStoredState<number[]>('full', []));
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    act(() => result.current[1]([1]));
    act(() => result.current[1](prev => [...prev, 2]));
    expect(result.current[0]).toEqual([1, 2]);
    expect(localStorage.getItem('full')).toBeNull();
    spy.mockRestore();
    act(() => result.current[1](prev => [...prev, 3]));
    expect(result.current[0]).toEqual([1, 2, 3]);
    expect(JSON.parse(localStorage.getItem('full')!)).toEqual([1, 2, 3]);
  });
});
