import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DataProvider, useData, type AppData } from './data-provider';

const STORAGE_KEY = 'life-forge-data';
const HOUR = 60 * 60 * 1000;
const NOON = new Date(2026, 5, 15, 12, 0, 0);

const renderData = () => renderHook(() => useData(), { wrapper: DataProvider });
const stored = (): AppData => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOON);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useData', () => {
  it('throws outside a DataProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useData())).toThrow('useData must be used within a DataProvider');
  });
});

describe('water tracking', () => {
  it('keeps entries less than two hours apart in one session', () => {
    const { result } = renderData();

    act(() => result.current.addWaterEntry(250));
    vi.advanceTimersByTime(2 * HOUR - 1);
    act(() => result.current.addWaterEntry(500));

    const [first, second] = result.current.data.waterEntries;
    expect(first.sessionStart).toBe(NOON.getTime());
    expect(second.sessionStart).toBe(first.sessionStart);
  });

  it('starts a new session after a gap of two hours or more', () => {
    const { result } = renderData();

    act(() => result.current.addWaterEntry(250));
    vi.advanceTimersByTime(2 * HOUR);
    act(() => result.current.addWaterEntry(500));

    const [first, second] = result.current.data.waterEntries;
    expect(second.sessionStart).toBe(NOON.getTime() + 2 * HOUR);
    expect(second.sessionStart).not.toBe(first.sessionStart);
  });

  it('measures the gap from the previous entry, not from the session start', () => {
    const { result } = renderData();

    act(() => result.current.addWaterEntry(250));
    vi.advanceTimersByTime(1.5 * HOUR);
    act(() => result.current.addWaterEntry(250));
    vi.advanceTimersByTime(1.5 * HOUR);
    act(() => result.current.addWaterEntry(250));

    const sessions = result.current.data.waterEntries.map(entry => entry.sessionStart);
    expect(new Set(sessions).size).toBe(1);
  });

  it('totals water per calendar day', () => {
    const { result } = renderData();
    const yesterday = new Date(2026, 5, 14, 12, 0, 0);

    vi.setSystemTime(yesterday);
    act(() => result.current.addWaterEntry(1000));
    vi.setSystemTime(NOON);
    act(() => result.current.addWaterEntry(250));
    act(() => result.current.addWaterEntry(500));

    expect(result.current.getTotalWaterForDate(NOON)).toBe(750);
    expect(result.current.getTotalWaterForDate(yesterday)).toBe(1000);
    expect(result.current.getWaterEntriesForDate(new Date(2026, 5, 13))).toEqual([]);
  });

  it('returns only the last two hours as the current session', () => {
    const { result } = renderData();

    act(() => result.current.addWaterEntry(250));
    vi.advanceTimersByTime(3 * HOUR);
    act(() => result.current.addWaterEntry(500));

    expect(result.current.getCurrentWaterSession().map(entry => entry.amount)).toEqual([500]);
  });
});

describe('goals', () => {
  it('adds a goal as not completed', () => {
    const { result } = renderData();

    act(() => result.current.addGoal('Read 20 pages'));

    expect(result.current.getGoalsForDate(NOON)).toMatchObject([
      { title: 'Read 20 pages', completed: false },
    ]);
    expect(result.current.getCompletedGoalsForDate(NOON)).toEqual([]);
  });

  it('records and clears completedAt when a goal is toggled', () => {
    const { result } = renderData();
    act(() => result.current.addGoal('Stretch'));
    const { id } = result.current.data.goalEntries[0];

    vi.advanceTimersByTime(HOUR);
    act(() => result.current.toggleGoal(id));
    expect(result.current.getCompletedGoalsForDate(NOON)).toMatchObject([
      { id, completed: true, completedAt: NOON.getTime() + HOUR },
    ]);

    act(() => result.current.toggleGoal(id));
    expect(result.current.data.goalEntries[0]).toMatchObject({ completed: false });
    expect(result.current.data.goalEntries[0].completedAt).toBeUndefined();
  });

  it('ignores an unknown goal id', () => {
    const { result } = renderData();
    act(() => result.current.addGoal('Stretch'));
    const before = result.current.data.goalEntries;

    act(() => result.current.toggleGoal('missing'));

    expect(result.current.data.goalEntries).toEqual(before);
  });
});

describe('mood', () => {
  it('returns the latest entry, or null when there is none', () => {
    const { result } = renderData();
    expect(result.current.getLatestMoodEntry()).toBeNull();

    act(() => result.current.addMoodEntry(4, '🙂'));
    act(() => result.current.addMoodEntry(8, '😄', 'good run'));

    expect(result.current.getLatestMoodEntry()).toMatchObject({ mood: 8, notes: 'good run' });
    expect(result.current.getMoodEntriesForDate(NOON)).toHaveLength(2);
  });
});

describe('focus sessions', () => {
  it('starts a session as not completed and completes it with an end time', () => {
    const { result } = renderData();

    let id = '';
    act(() => {
      id = result.current.startFocusSession('work', 25);
    });
    expect(result.current.getFocusSessionsForDate(NOON)).toMatchObject([
      { id, type: 'work', duration: 25, completed: false, startTime: NOON.getTime() },
    ]);

    vi.advanceTimersByTime(25 * 60 * 1000);
    act(() => result.current.endFocusSession(id));

    expect(result.current.data.focusSessions[0]).toMatchObject({
      completed: true,
      endTime: NOON.getTime() + 25 * 60 * 1000,
    });
  });
});

describe('localStorage persistence', () => {
  it('writes every change under the life-forge-data key', () => {
    const { result } = renderData();

    act(() => result.current.addWaterEntry(250));
    act(() => result.current.addGoal('Stretch'));

    expect(stored().waterEntries).toMatchObject([{ amount: 250 }]);
    expect(stored().goalEntries).toMatchObject([{ title: 'Stretch' }]);
  });

  it('loads saved data on mount', () => {
    const saved: AppData = {
      waterEntries: [
        { id: 'w1', timestamp: NOON.getTime(), amount: 750, sessionStart: NOON.getTime() },
      ],
      moodEntries: [],
      goalEntries: [],
      focusSessions: [],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));

    const { result } = renderData();

    expect(result.current.getTotalWaterForDate(NOON)).toBe(750);
    expect(stored()).toEqual(saved);
  });

  it('falls back to empty data when the saved value is not JSON', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem(STORAGE_KEY, '{not json');

    const { result } = renderData();

    expect(result.current.data.waterEntries).toEqual([]);
    expect(result.current.data.goalEntries).toEqual([]);
  });

  it('clears state and storage', () => {
    const { result } = renderData();
    act(() => result.current.addWaterEntry(250));

    act(() => result.current.clearAllData());

    expect(result.current.data.waterEntries).toEqual([]);
    expect(stored().waterEntries).toEqual([]);
  });
});

describe('export and import', () => {
  it('round-trips data through exportData and importData', () => {
    const first = renderData();
    act(() => first.result.current.addWaterEntry(500));
    act(() => first.result.current.addGoal('Stretch'));
    const exported = first.result.current.exportData();
    expect(JSON.parse(exported)).toMatchObject({ version: '1.0.0', exportedAt: NOON.getTime() });
    first.unmount();
    localStorage.clear();

    const second = renderData();
    act(() => second.result.current.importData(exported));

    expect(second.result.current.data.waterEntries).toMatchObject([{ amount: 500 }]);
    expect(second.result.current.data.goalEntries).toMatchObject([{ title: 'Stretch' }]);
    expect(second.result.current.data.lastBackup).toBe(NOON.getTime());
  });

  it('rejects text that is not JSON', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderData();

    expect(() => result.current.importData('nope')).toThrow('Invalid data format');
  });

  it('ignores JSON that lacks the expected collections', () => {
    const { result } = renderData();
    act(() => result.current.addWaterEntry(250));

    act(() => result.current.importData(JSON.stringify({ waterEntries: [] })));

    expect(result.current.data.waterEntries).toHaveLength(1);
  });
});
