/* global importScripts */
/**
 * Client-side Pyodide Web Worker for QuadCode's AI DSA Mentor.
 * Runs student Python completely inside the browser WASM sandbox — never on the API.
 */

const PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';

let pyodideReadyPromise = null;

async function ensurePyodide() {
  if (!pyodideReadyPromise) {
    pyodideReadyPromise = (async () => {
      importScripts(`${PYODIDE_BASE}pyodide.js`);
      const py = await self.loadPyodide({ indexURL: PYODIDE_BASE });
      return py;
    })();
  }
  return pyodideReadyPromise;
}

const HARNESS_PY = `
import copy
import json
import traceback

def _values_equal(a, b):
    if isinstance(a, bool) or isinstance(b, bool):
        return type(a) is type(b) and a == b
    if isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)):
        return len(a) == len(b) and all(_values_equal(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(_values_equal(a[k], b[k]) for k in a)
    if isinstance(a, float) or isinstance(b, float):
        if isinstance(a, (int, float)) and isinstance(b, (int, float)):
            return abs(a - b) < 1e-6
    return a == b

def _to_json_safe(val):
    if val is None or isinstance(val, (bool, int, float, str)):
        return val
    if isinstance(val, (list, tuple)):
        return [_to_json_safe(x) for x in val]
    if isinstance(val, dict):
        return {str(k): _to_json_safe(v) for k, v in val.items()}
    return repr(val)

def _format_tb(exc):
    lines = traceback.format_exception(type(exc), exc, exc.__traceback__)
    kept = [
        ln.rstrip()
        for ln in lines
        if "<student>" in ln or ln.startswith(type(exc).__name__) or not ln.lstrip().startswith("File ")
    ]
    text = "\\n".join(kept).strip()
    return (text or f"{type(exc).__name__}: {exc}")[:1000]

def _run_suite(payload_json):
    data = json.loads(payload_json)
    code = data.get("code") or ""
    fn_name = data.get("functionName") or "solve"
    cases = data.get("testCases") or []

    def expected_of(c):
        return c.get("expected") if "expected" in c and c.get("expected") is not None else c.get("output")

    if not code.strip():
        return json.dumps([
            {"input": c.get("input"), "expected": expected_of(c), "actual": None, "error": "No code submitted yet."}
            for c in cases
        ])

    ns = {}
    try:
        compiled = compile(code, "<student>", "exec")
        exec(compiled, ns, ns)
    except SyntaxError as exc:
        err = f"SyntaxError at line {exc.lineno}: {exc.msg}"
        return json.dumps([
            {"input": c.get("input"), "expected": expected_of(c), "actual": None, "error": err}
            for c in cases
        ])
    except Exception as exc:
        err = _format_tb(exc)
        return json.dumps([
            {"input": c.get("input"), "expected": expected_of(c), "actual": None, "error": err}
            for c in cases
        ])

    fn = ns.get(fn_name)
    if not callable(fn):
        err = f"Function '{fn_name}' not found. Define def {fn_name}(...)."
        return json.dumps([
            {"input": c.get("input"), "expected": expected_of(c), "actual": None, "error": err}
            for c in cases
        ])

    out = []
    for c in cases:
        raw_input = c.get("input")
        exp = expected_of(c)
        try:
            arg_copy = copy.deepcopy(raw_input)
            if isinstance(arg_copy, dict):
                actual = fn(**arg_copy)
            elif isinstance(arg_copy, list):
                actual = fn(arg_copy)
            else:
                actual = fn(arg_copy)
            safe_actual = _to_json_safe(actual)
            out.append({
                "input": raw_input,
                "expected": exp,
                "actual": safe_actual,
                "error": None,
                "passed": bool(_values_equal(safe_actual, exp)),
            })
        except Exception as exc:
            out.append({
                "input": raw_input,
                "expected": exp,
                "actual": None,
                "error": _format_tb(exc),
                "passed": False,
            })
    return json.dumps(out)
`;

let harnessInstalled = false;

self.onmessage = async (event) => {
  const msg = event.data || {};
  if (msg.type === 'warmup') {
    try {
      const py = await ensurePyodide();
      if (!harnessInstalled) {
        await py.runPythonAsync(HARNESS_PY);
        harnessInstalled = true;
      }
      self.postMessage({ type: 'ready', id: msg.id });
    } catch (err) {
      pyodideReadyPromise = null;
      self.postMessage({
        type: 'load_error',
        id: msg.id,
        error: err?.message || 'Failed to load Pyodide runtime.',
      });
    }
    return;
  }

  if (msg.type !== 'run') return;

  try {
    const py = await ensurePyodide();
    if (!harnessInstalled) {
      await py.runPythonAsync(HARNESS_PY);
      harnessInstalled = true;
    }
    // Signal ready right before executing so the 5s timeout excludes initial Pyodide download/boot.
    self.postMessage({ type: 'ready', id: msg.id });

    py.globals.set('_qc_payload', JSON.stringify({
      code: msg.code || '',
      functionName: msg.functionName || 'solve',
      testCases: msg.testCases || [],
    }));
    const rawJson = py.runPython('_run_suite(_qc_payload)');
    const results = JSON.parse(rawJson);
    self.postMessage({ type: 'result', id: msg.id, results });
  } catch (err) {
    self.postMessage({
      type: 'error',
      id: msg.id,
      error: err?.message || 'Failed to execute Python in browser.',
    });
  }
};
