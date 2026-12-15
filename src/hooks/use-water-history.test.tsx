import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DataProvider, type AppData, type WaterEntry } from '@/lib/providers/data-provider';
import { useWaterHistory } from './use-water-history';

const NOON = new Date(2026, 5, 15, 12, 0, 0);

const daysAgo = (days: number) => {
  const date = new Date(NOON);
  date.setDate(date.getDate() - days);
  return date.getTime();
};

const entry = (days: number, amount: number): WaterEntry => ({
  id: `${days}-${amount}`,
  timestamp: daysAgo(days),
  amount,
  sessionStart: daysAgo(days),
});

const seed = (waterEntries: WaterEntry[]) => {
  const data: AppData = { waterEntries, moodEntries: [], goalEntries: [], focusSessions: [] };
  localStorage.setItem('life-forge-data', JSON.stringify(data));
};

const renderWater = () => renderHook(() => useWaterHistory(), { wrapper: DataProvider });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOON);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useWaterHistory', () => {
  it('reports progress against the 2000 ml daily goal', () => {
    const { result } = renderWater();

    act(() => result.current.addMediumCup());

    expect(result.current.todayTotal).toBe(500);
    expect(result.current.goalProgress).toBe(25);
    expect(result.current.goalReached).toBe(false);
    expect(result.current.getRemainingForGoal()).toBe(1500);
    expect(result.current.getHydrationLevel().level).toBe('low');
  });

  it('caps progress at 100% once the goal is reached', () => {
    seed([entry(0, 1000), entry(0, 1000), entry(0, 750)]);
    const { result } = renderWater();

    expect(result.current.goalProgress).toBe(100);
    expect(result.current.goalReached).toBe(true);
    expect(result.current.getRemainingForGoal()).toBe(0);
    expect(result.current.getSuggestedDrinkSize()).toBe(0);
    expect(result.current.getHydrationLevel().level).toBe('excellent');
  });

  it.each([
    [1800, 250],
    [1600, 500],
    [1300, 750],
    [0, 1000],
  ])('with %i ml logged suggests a %i ml drink', (logged, suggested) => {
    seed(logged ? [entry(0, logged)] : []);
    const { result } = renderWater();

    expect(result.current.getSuggestedDrinkSize()).toBe(suggested);
  });

  it('counts consecutive days that met the goal, ending today', () => {
    seed([entry(0, 2000), entry(1, 2500), entry(2, 2000), entry(4, 3000)]);
    const { result } = renderWater();

    expect(result.current.getWaterStreak()).toBe(3);
  });

  it('has no streak when today is below the goal', () => {
    seed([entry(0, 500), entry(1, 2500)]);
    const { result } = renderWater();

    expect(result.current.getWaterStreak()).toBe(0);
  });

  it('returns history oldest first with a per-day total', () => {
    seed([entry(0, 500), entry(1, 2000), entry(1, 250)]);
    const { result } = renderWater();

    const history = result.current.getWaterHistoryForDays(3);

    expect(history.map(day => day.total)).toEqual([0, 2250, 500]);
    expect(history.map(day => day.goalReached)).toEqual([false, true, false]);
    expect(result.current.getAverageDailyIntake(3)).toBe(917);
    expect(result.current.getBestDayThisWeek().total).toBe(2250);
  });
});
