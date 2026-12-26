/**
 * Typed wrapper around pyodideWorker.js.
 * - Executes Python test cases strictly in the browser Web Worker (never in the API).
 * - Enforces a 5-second timeout that starts ONLY after Pyodide signals `ready`
 *   (excluding initial runtime download/boot time).
 * - Terminates and resets the worker on timeout (e.g. infinite loops).
 */

export interface MentorTestCase {
  input: unknown;
  expected?: unknown;
  output?: unknown;
}

export interface MentorTestResult {
  input: unknown;
  expected: unknown;
  actual: unknown;
  error: string | null;
  passed?: boolean;
}

export interface RunTestsResponse {
  results: MentorTestResult[];
  timedOut: boolean;
  loadError?: string;
}

export interface WorkerLike {
  onmessage: ((ev: MessageEvent) => void) | null;
  onerror: ((ev: ErrorEvent) => void) | null;
  postMessage: (msg: unknown) => void;
  terminate: () => void;
}

const DEFAULT_TIMEOUT_MS = 5000;
let sharedWorker: WorkerLike | null = null;
let reqCounter = 0;

function getExpected(tc: MentorTestCase): unknown {
  return tc.expected !== undefined && tc.expected !== null ? tc.expected : (tc.output ?? null);
}

export function normalizeMentorTestResult(tc: MentorTestCase, raw?: Partial<MentorTestResult>): MentorTestResult {
  return {
    input: raw?.input !== undefined ? raw.input : tc.input,
    expected: raw?.expected !== undefined ? raw.expected : getExpected(tc),
    actual: raw?.actual !== undefined ? raw.actual : null,
    error: typeof raw?.error === 'string' && raw.error ? raw.error : null,
    ...(typeof raw?.passed === 'boolean' ? { passed: raw.passed } : {}),
  };
}

function defaultCreateWorker(): WorkerLike {
  return new Worker(new URL('../workers/pyodideWorker.js', import.meta.url));
}

export function resetPyodideWorker(): void {
  if (sharedWorker) {
    sharedWorker.terminate();
    sharedWorker = null;
  }
}

export function runPythonTestsInWorker(options: {
  code: string;
  functionName?: string;
  testCases: MentorTestCase[];
  timeoutMs?: number;
  createWorker?: () => WorkerLike;
}): Promise<RunTestsResponse> {
  const {
    code,
    functionName = 'solve',
    testCases,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    createWorker = defaultCreateWorker,
  } = options;

  if (!testCases || testCases.length === 0) {
    return Promise.resolve({ results: [], timedOut: false });
  }

  if (!code || !code.trim()) {
    return Promise.resolve({
      timedOut: false,
      results: testCases.map((tc) =>
        normalizeMentorTestResult(tc, { actual: null, error: 'No code submitted yet.', passed: false })
      ),
    });
  }

  if (!sharedWorker) {
    sharedWorker = createWorker();
  }
  const worker = sharedWorker;
  const id = ++reqCounter;

  return new Promise((resolve) => {
    let settled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      worker.onmessage = null;
      worker.onerror = null;
    };

    const finish = (resp: RunTestsResponse) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(resp);
    };

    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data || {};
      if (msg.id !== id) return;

      if (msg.type === 'ready') {
        // Start execution timeout strictly after Pyodide finishes loading.
        if (timerId === null) {
          timerId = setTimeout(() => {
            if (sharedWorker === worker) {
              sharedWorker.terminate();
              sharedWorker = null;
            } else {
              worker.terminate();
            }
            finish({
              timedOut: true,
              results: testCases.map((tc) =>
                normalizeMentorTestResult(tc, {
                  actual: null,
                  error: `Time limit exceeded (${Math.round(timeoutMs / 1000)}s). Check for an infinite loop.`,
                  passed: false,
                })
              ),
            });
          }, timeoutMs);
        }
        return;
      }

      if (msg.type === 'result') {
        const list = Array.isArray(msg.results) ? msg.results : [];
        finish({
          timedOut: false,
          results: testCases.map((tc, idx) => normalizeMentorTestResult(tc, list[idx])),
        });
        return;
      }

      if (msg.type === 'load_error' || msg.type === 'error') {
        const errText = msg.error || 'Python runner failed in the browser.';
        finish({
          timedOut: false,
          loadError: msg.type === 'load_error' ? errText : undefined,
          results: testCases.map((tc) =>
            normalizeMentorTestResult(tc, { actual: null, error: errText, passed: false })
          ),
        });
      }
    };

    worker.onerror = (event: ErrorEvent) => {
      if (sharedWorker === worker) {
        sharedWorker.terminate();
        sharedWorker = null;
      }
      const errText = event?.message || 'Web Worker crashed while running Python.';
      finish({
        timedOut: false,
        results: testCases.map((tc) =>
          normalizeMentorTestResult(tc, { actual: null, error: errText, passed: false })
        ),
      });
    };

    worker.postMessage({
      type: 'run',
      id,
      code,
      functionName,
      testCases,
    });
  });
}
