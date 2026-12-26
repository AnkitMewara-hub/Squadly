import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  normalizeMentorTestResult,
  resetPyodideWorker,
  runPythonTestsInWorker,
  type WorkerLike,
} from '../utils/pyodideRunner';

class MockWorker implements WorkerLike {
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: ErrorEvent) => void) | null = null;
  terminated = false;
  lastMsg: any = null;
  postMessage(msg: any) {
    this.lastMsg = msg;
  }
  terminate() {
    this.terminated = true;
  }
  emit(data: any) {
    this.onmessage?.({ data } as MessageEvent);
  }
}

describe('pyodideRunner (Phase 1)', () => {
  afterEach(() => {
    resetPyodideWorker();
    vi.useRealTimers();
  });

  it('normalizes test results with input, expected, actual, and error', () => {
    const out = normalizeMentorTestResult(
      { input: { nums: [2, 7] }, output: [0, 1] },
      { actual: [0, 1], error: null, passed: true }
    );
    expect(out).toEqual({
      input: { nums: [2, 7] },
      expected: [0, 1],
      actual: [0, 1],
      error: null,
      passed: true,
    });
  });

  it('handles empty code immediately without spawning a worker', async () => {
    const factory = vi.fn(() => new MockWorker());
    const resp = await runPythonTestsInWorker({
      code: '   \n  ',
      testCases: [{ input: { x: 1 }, expected: 1 }],
      createWorker: factory,
    });
    expect(factory).not.toHaveBeenCalled();
    expect(resp.timedOut).toBe(false);
    expect(resp.results[0].error).toBe('No code submitted yet.');
  });

  it('excludes initial Pyodide load time from the 5s execution timeout', async () => {
    vi.useFakeTimers();
    const w = new MockWorker();
    const promise = runPythonTestsInWorker({
      code: 'def solve(x): return x',
      testCases: [{ input: { x: 2 }, expected: 2 }],
      timeoutMs: 5000,
      createWorker: () => w,
    });

    // Simulate slow 12s initial Pyodide download BEFORE `ready`
    vi.advanceTimersByTime(12000);
    expect(w.terminated).toBe(false);

    // Worker finishes booting and starts execution
    w.emit({ type: 'ready', id: w.lastMsg.id });
    vi.advanceTimersByTime(200);
    w.emit({
      type: 'result',
      id: w.lastMsg.id,
      results: [{ input: { x: 2 }, expected: 2, actual: 2, error: null, passed: true }],
    });

    const resp = await promise;
    expect(resp.timedOut).toBe(false);
    expect(resp.results[0]).toEqual({
      input: { x: 2 },
      expected: 2,
      actual: 2,
      error: null,
      passed: true,
    });
  });

  it('terminates the worker after 5s post-ready on infinite loops', async () => {
    vi.useFakeTimers();
    const w = new MockWorker();
    const promise = runPythonTestsInWorker({
      code: 'def solve(x):\n    while True: pass',
      testCases: [{ input: { x: 1 }, expected: 1 }],
      timeoutMs: 5000,
      createWorker: () => w,
    });

    w.emit({ type: 'ready', id: w.lastMsg.id });
    vi.advanceTimersByTime(5000);

    const resp = await promise;
    expect(w.terminated).toBe(true);
    expect(resp.timedOut).toBe(true);
    expect(resp.results[0].error).toContain('Time limit exceeded');
  });
});
