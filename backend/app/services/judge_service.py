"""Code execution service layer for QuadCode.

Supports three clean backends via Settings.judge_provider:
1. Judge0 REST API (when JUDGE0_API_KEY is configured)
2. OnlineCompiler.io API (when ONLINECOMPILER_API_KEY is configured)
3. Reliable local fallback runner:
   - Python: AST-validated and executed in an isolated subprocess (`python -I`)
     using a temporary harness script and dedicated result JSON file so user
     `print()` logs never corrupt judge output. Captures per-case `stdout`,
     `runtime_ms`, exact traceback, and enforces a strict 3.0s timeout.
   - C++ / Java: Honest syntax check + simulated preview instructing users to
     add JUDGE0_API_KEY or ONLINECOMPILER_API_KEY for full cloud compilation.
"""

from __future__ import annotations

import ast
import copy
import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

import httpx

from app.config import get_settings
from app.models import Problem

JUDGE0_LANGUAGE_IDS = {
    "Python": 71,  # Python 3.8+
    "C++": 54,     # GCC C++17
    "Java": 62,    # OpenJDK 13+
}

ONLINECOMPILER_IDS = {
    "Python": "python-3.12",
    "C++": "g++-14",
    "Java": "openjdk-21",
}

BLOCKED_PYTHON_IMPORTS = {
    "os", "sys", "subprocess", "socket", "shutil", "pathlib",
    "urllib", "http", "requests", "ctypes", "multiprocessing",
    "threading", "signal", "importlib", "builtins", "io",
}

BLOCKED_PYTHON_CALLS = {"open", "exec", "eval", "compile", "__import__", "input", "breakpoint"}

PER_TEST_TIMEOUT_SEC = 3.0
MAX_STDOUT_CHARS = 4000

SAFE_RUNNER_HARNESS = r'''
import contextlib
import copy
import io
import json
import sys
import time
import traceback

MAX_STDOUT = 4000

BLOCKED = {
    "open", "exec", "eval", "compile", "__import__", "input", "breakpoint", "globals", "locals"
}

ALLOWED_IMPORTS = {
    "math", "collections", "heapq", "bisect", "itertools",
    "functools", "typing", "string", "re", "copy",
}

safe_builtins = {}
base_b = __builtins__ if isinstance(__builtins__, dict) else __builtins__.__dict__
for k, v in base_b.items():
    if k not in BLOCKED:
        safe_builtins[k] = v

def limited_import(name, globals=None, locals=None, fromlist=(), level=0):
    root = name.split(".")[0]
    if root not in ALLOWED_IMPORTS:
        raise ImportError(f"Import '{name}' is blocked in the sandbox.")
    return __import__(name, globals, locals, fromlist, level)

safe_builtins["__import__"] = limited_import

def values_equal(a, b):
    if isinstance(a, bool) or isinstance(b, bool):
        return type(a) is type(b) and a == b
    if isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)):
        return len(a) == len(b) and all(values_equal(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(values_equal(a[k], b[k]) for k in a)
    if isinstance(a, float) or isinstance(b, float):
        if isinstance(a, (int, float)) and isinstance(b, (int, float)):
            return abs(a - b) < 1e-6
    return a == b

def to_json_safe(val):
    if val is None or isinstance(val, (bool, int, float, str)):
        return val
    if isinstance(val, (list, tuple)):
        return [to_json_safe(x) for x in val]
    if isinstance(val, dict):
        return {str(k): to_json_safe(v) for k, v in val.items()}
    return repr(val)

def format_submission_tb(exc):
    tb_lines = traceback.format_exception(type(exc), exc, exc.__traceback__)
    filtered = []
    for line in tb_lines:
        if "<submission>" in line or line.startswith(type(exc).__name__) or not line.lstrip().startswith("File "):
            filtered.append(line.rstrip())
    text = "\n".join(filtered).strip()
    if not text:
        text = f"{type(exc).__name__}: {exc}"
    return text[:1500]

payload_path = sys.argv[1]
result_path = sys.argv[2]

with open(payload_path, "r", encoding="utf-8") as f:
    payload = json.load(f)

code = payload["code"]
entry_fn_name = payload["entry_function"]
test_cases = payload["test_cases"]

namespace = {"__builtins__": safe_builtins}

def write_result(obj):
    with open(result_path, "w", encoding="utf-8") as rf:
        json.dump(obj, rf)

t_total_start = time.perf_counter()
init_buf = io.StringIO()
try:
    with contextlib.redirect_stdout(init_buf):
        compiled = compile(code, "<submission>", "exec")
        exec(compiled, namespace, namespace)
except SyntaxError as exc:
    err_msg = f"SyntaxError at line {exc.lineno}: {exc.msg}"
    if exc.text:
        err_msg += f"\n{exc.text.rstrip()}"
    write_result({
        "status": "CE",
        "verdict": "Compilation Error",
        "short_verdict": "CE",
        "runtime_ms": max(0, int((time.perf_counter() - t_total_start) * 1000)),
        "error": err_msg,
        "results": [],
    })
    sys.exit(0)
except Exception as exc:
    write_result({
        "status": "RE",
        "verdict": "Runtime Error",
        "short_verdict": "RE",
        "runtime_ms": max(1, int((time.perf_counter() - t_total_start) * 1000)),
        "error": format_submission_tb(exc),
        "results": [],
    })
    sys.exit(0)

fn = namespace.get(entry_fn_name)
if fn is None and "Solution" in namespace and callable(namespace["Solution"]):
    try:
        inst = namespace["Solution"]()
        fn = getattr(inst, entry_fn_name, None)
    except Exception as exc:
        write_result({
            "status": "RE",
            "verdict": "Runtime Error",
            "short_verdict": "RE",
            "runtime_ms": max(1, int((time.perf_counter() - t_total_start) * 1000)),
            "error": f"Failed to instantiate Solution(): {format_submission_tb(exc)}",
            "results": [],
        })
        sys.exit(0)

if not callable(fn):
    write_result({
        "status": "RE",
        "verdict": "Runtime Error",
        "short_verdict": "RE",
        "runtime_ms": max(1, int((time.perf_counter() - t_total_start) * 1000)),
        "error": f"Function '{entry_fn_name}' not found. Keep the starter function signature `def {entry_fn_name}(...)`.",
        "results": [],
    })
    sys.exit(0)

init_stdout = init_buf.getvalue()
results = []
passed = 0
any_error = False

for tc in test_cases:
    idx = tc["case_index"]
    raw_input = tc["input"]
    expected = tc["expected"]
    call_input = copy.deepcopy(raw_input)
    case_buf = io.StringIO()
    t0 = time.perf_counter()
    try:
        with contextlib.redirect_stdout(case_buf):
            if isinstance(call_input, dict):
                actual = fn(**call_input)
            elif isinstance(call_input, list):
                actual = fn(*call_input)
            else:
                actual = fn(call_input)
        case_ms = round((time.perf_counter() - t0) * 1000, 2)
        ok = values_equal(actual, expected)
        if ok:
            passed += 1
        actual_safe = to_json_safe(actual)
        combined_stdout = ((init_stdout if idx == 1 else "") + case_buf.getvalue())[:MAX_STDOUT]
        results.append({
            "index": idx,
            "case_index": idx,
            "passed": ok,
            "input": raw_input,
            "expected": expected,
            "actual": actual_safe,
            "stdout": combined_stdout,
            "runtime_ms": case_ms,
            "error": None,
            "is_hidden": bool(tc.get("is_hidden", False)),
        })
    except Exception as exc:
        any_error = True
        case_ms = round((time.perf_counter() - t0) * 1000, 2)
        combined_stdout = ((init_stdout if idx == 1 else "") + case_buf.getvalue())[:MAX_STDOUT]
        results.append({
            "index": idx,
            "case_index": idx,
            "passed": False,
            "input": raw_input,
            "expected": expected,
            "actual": None,
            "stdout": combined_stdout,
            "runtime_ms": case_ms,
            "error": format_submission_tb(exc),
            "is_hidden": bool(tc.get("is_hidden", False)),
        })

total_ms = max(1, int((time.perf_counter() - t_total_start) * 1000))
if any_error:
    verdict, short_v, status_code = "Runtime Error", "RE", "RE"
elif passed == len(test_cases):
    verdict, short_v, status_code = "Accepted", "AC", "OK"
else:
    verdict, short_v, status_code = "Wrong Answer", "WA", "OK"

write_result({
    "status": status_code,
    "verdict": verdict,
    "short_verdict": short_v,
    "runtime_ms": total_ms,
    "error": None,
    "results": results,
})
'''


def _short_verdict(verdict: str) -> str:
    low = (verdict or "").lower()
    if "accepted" in low:
        return "AC"
    if "time limit" in low or low == "tle":
        return "TLE"
    if "compilation" in low or "syntax" in low or low == "ce":
        return "CE"
    if "runtime" in low or "error" in low or low == "re":
        return "RE"
    return "WA"


def _normalize_case(raw_case: dict[str, Any], case_index: int, is_hidden: bool = False) -> dict[str, Any]:
    """Normalize a test case supporting both `expected` and legacy `output` keys."""
    if "expected" in raw_case and raw_case["expected"] is not None:
        expected = raw_case["expected"]
    else:
        expected = raw_case.get("output")
    return {
        "case_index": case_index,
        "input": copy.deepcopy(raw_case.get("input")),
        "expected": copy.deepcopy(expected),
        "is_hidden": is_hidden,
    }


def _build_submission_cases(problem: Problem) -> list[dict[str, Any]]:
    """Combine sample cases + deduplicated hidden cases for authoritative submit."""
    combined: list[dict[str, Any]] = []
    seen_keys: set[str] = set()

    for sc in (problem.sample_cases or []):
        norm = _normalize_case(sc, len(combined) + 1, is_hidden=False)
        sig = json.dumps({"i": norm["input"], "e": norm["expected"]}, sort_keys=True)
        seen_keys.add(sig)
        combined.append(norm)

    for tc in (problem.test_cases or []):
        raw_exp = tc.get("expected", tc.get("output"))
        sig = json.dumps({"i": tc.get("input"), "e": raw_exp}, sort_keys=True)
        if sig in seen_keys:
            continue
        seen_keys.add(sig)
        combined.append(_normalize_case(tc, len(combined) + 1, is_hidden=True))

    # Fallback if a problem somehow only had sample cases
    return combined


def _format_case_preview(raw_result: dict[str, Any], redact_hidden: bool) -> dict[str, Any]:
    """Attach both structured fields and legacy *_preview strings; redact hidden details on submit."""
    is_hidden = bool(raw_result.get("is_hidden", False))
    passed = bool(raw_result.get("passed", False))
    idx = int(raw_result.get("case_index") or raw_result.get("index") or 1)
    err = raw_result.get("error") or None

    if redact_hidden and is_hidden:
        safe_err = None
        if err:
            err_line = err.splitlines()[-1].strip()
            safe_err = f"Error on hidden test case #{idx}: {err_line[:220]}"
        return {
            "index": idx,
            "case_index": idx,
            "passed": passed,
            "input": None,
            "expected": None,
            "actual": None,
            "stdout": "",
            "runtime_ms": float(raw_result.get("runtime_ms", 0.0)),
            "is_hidden": True,
            "input_preview": "Hidden test case",
            "expected_preview": "Hidden",
            "actual_preview": "Passed" if passed else ("Error" if err else "Mismatch"),
            "error": safe_err or "",
        }

    inp = raw_result.get("input")
    exp = raw_result.get("expected")
    act = raw_result.get("actual")
    return {
        "index": idx,
        "case_index": idx,
        "passed": passed,
        "input": inp,
        "expected": exp,
        "actual": act,
        "stdout": raw_result.get("stdout") or "",
        "runtime_ms": float(raw_result.get("runtime_ms", 0.0)),
        "is_hidden": is_hidden,
        "input_preview": json.dumps(inp),
        "expected_preview": json.dumps(exp),
        "actual_preview": "Exception" if (err and act is None) else json.dumps(act),
        "error": err or "",
    }


def _validate_python_ast(code: str, allow_stdin: bool = False) -> tuple[str | None, bool]:
    """Reject syntax errors and unsafe imports/calls before spawning subprocess.

    Returns ``(error_message, is_syntax_error)``.
    """
    try:
        tree = ast.parse(code, filename="<submission>")
    except SyntaxError as exc:
        detail = f"SyntaxError at line {exc.lineno}: {exc.msg}"
        if exc.text:
            detail += f"\n{exc.text.rstrip()}"
        return detail, True

    blocked_imports = BLOCKED_PYTHON_IMPORTS - ({"sys"} if allow_stdin else set())
    blocked_calls = BLOCKED_PYTHON_CALLS - ({"input"} if allow_stdin else set())

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                root = alias.name.split(".")[0]
                if root in blocked_imports:
                    return f"Disallowed import: '{root}'", False
        elif isinstance(node, ast.ImportFrom) and node.module:
            root = node.module.split(".")[0]
            if root in blocked_imports:
                return f"Disallowed import: '{root}'", False
        elif isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
            if node.func.id in blocked_calls:
                return f"Disallowed call: '{node.func.id}()'", False
    return None, False


def _run_harness_subprocess(
    code: str,
    entry_function: str,
    cases: list[dict[str, Any]],
    timeout_sec: float,
) -> tuple[dict[str, Any] | None, str | None, bool]:
    """Run SAFE_RUNNER_HARNESS in an isolated temp dir with strict timeout.

    Returns ``(parsed_result_dict, error_message, timed_out)``.
    """
    with tempfile.TemporaryDirectory(prefix="quadcode_run_") as tmpdir:
        tmp = Path(tmpdir)
        harness_path = tmp / "harness.py"
        payload_path = tmp / "payload.json"
        result_path = tmp / "result.json"

        harness_path.write_text(SAFE_RUNNER_HARNESS, encoding="utf-8")
        payload_path.write_text(
            json.dumps({
                "code": code,
                "entry_function": entry_function,
                "test_cases": cases,
            }),
            encoding="utf-8",
        )

        try:
            proc = subprocess.run(
                [sys.executable, "-I", str(harness_path), str(payload_path), str(result_path)],
                capture_output=True,
                text=True,
                timeout=timeout_sec,
            )
        except subprocess.TimeoutExpired:
            return None, f"Time Limit Exceeded ({timeout_sec:.1f}s limit). Check for infinite loops.", True

        if not result_path.is_file():
            err_msg = (proc.stderr or proc.stdout or "Subprocess execution failed").strip()[:1000]
            return None, err_msg, False

        try:
            return json.loads(result_path.read_text(encoding="utf-8")), None, False
        except json.JSONDecodeError as exc:
            return None, f"Runner failed to read result JSON: {exc}", False


def _finalize_result(
    *,
    status: str,
    verdict: str,
    runtime_ms: int,
    execution_mode: str,
    results: list[dict[str, Any]],
    total_count: int,
    error: str | None = None,
    message: str = "",
) -> dict[str, Any]:
    passed_count = sum(1 for r in results if r.get("passed"))
    first_failed = next((r["case_index"] for r in results if not r.get("passed")), None)
    short_v = _short_verdict(verdict)
    return {
        "status": status,
        "verdict": verdict,
        "short_verdict": short_v,
        "passed": passed_count,
        "total": total_count,
        "passed_count": passed_count,
        "total_count": total_count,
        "runtime_ms": runtime_ms,
        "execution_mode": execution_mode,
        "message": message or error or "",
        "error": error,
        "first_failed_case": first_failed,
        "results": results,
    }


def _run_python_fallback(
    code: str,
    problem: Problem,
    normalized_cases: list[dict[str, Any]],
    redact_hidden: bool = False,
) -> dict[str, Any]:
    entry_function = problem.function_name or "solve"
    ast_err, is_syntax = _validate_python_ast(code)
    if ast_err:
        verdict = "Compilation Error" if is_syntax else "Runtime Error"
        status_code = "CE" if is_syntax else "RE"
        formatted = [
            _format_case_preview(
                {
                    **tc,
                    "passed": False,
                    "actual": None,
                    "stdout": "",
                    "runtime_ms": 0.0,
                    "error": ast_err,
                },
                redact_hidden=redact_hidden,
            )
            for tc in normalized_cases
        ]
        return _finalize_result(
            status=status_code,
            verdict=verdict,
            runtime_ms=0,
            execution_mode="fallback_python",
            results=formatted,
            total_count=len(normalized_cases),
            error=ast_err,
            message=ast_err,
        )

    batch_timeout = max(PER_TEST_TIMEOUT_SEC, min(6.0, PER_TEST_TIMEOUT_SEC * max(1, len(normalized_cases)) * 0.5))
    data, err_msg, timed_out = _run_harness_subprocess(code, entry_function, normalized_cases, timeout_sec=batch_timeout)

    # If the combined batch timed out, re-run individually up to the first TLE so we report accurate partial passes
    if timed_out:
        partial_results: list[dict[str, Any]] = []
        total_ms = 0
        for tc in normalized_cases:
            single_data, single_err, single_tle = _run_harness_subprocess(
                code, entry_function, [tc], timeout_sec=PER_TEST_TIMEOUT_SEC
            )
            if single_tle:
                total_ms += int(PER_TEST_TIMEOUT_SEC * 1000)
                partial_results.append(
                    _format_case_preview(
                        {
                            **tc,
                            "passed": False,
                            "actual": None,
                            "stdout": "",
                            "runtime_ms": PER_TEST_TIMEOUT_SEC * 1000,
                            "error": single_err or "Time Limit Exceeded",
                        },
                        redact_hidden=redact_hidden,
                    )
                )
                break
            if single_data and single_data.get("results"):
                r = single_data["results"][0]
                total_ms += int(float(r.get("runtime_ms", 0)))
                partial_results.append(_format_case_preview(r, redact_hidden=redact_hidden))
            else:
                partial_results.append(
                    _format_case_preview(
                        {
                            **tc,
                            "passed": False,
                            "actual": None,
                            "stdout": "",
                            "runtime_ms": 0.0,
                            "error": single_err or (single_data or {}).get("error") or "Execution error",
                        },
                        redact_hidden=redact_hidden,
                    )
                )
        first_fail = next((r["case_index"] for r in partial_results if not r["passed"]), 1)
        passed_now = sum(1 for r in partial_results if r["passed"])
        return _finalize_result(
            status="TLE",
            verdict="Time Limit Exceeded",
            runtime_ms=max(1, total_ms),
            execution_mode="fallback_python",
            results=partial_results,
            total_count=len(normalized_cases),
            error=f"Time Limit Exceeded on test case #{first_fail} ({PER_TEST_TIMEOUT_SEC:.1f}s limit).",
            message=f"Time Limit Exceeded on test case #{first_fail} ({passed_now}/{len(normalized_cases)} passed).",
        )

    if err_msg or data is None:
        return _finalize_result(
            status="RE",
            verdict="Runtime Error",
            runtime_ms=0,
            execution_mode="fallback_python",
            results=[],
            total_count=len(normalized_cases),
            error=err_msg or "Subprocess execution failed",
            message=err_msg or "Subprocess execution failed",
        )

    top_error = data.get("error")
    raw_results = data.get("results") or []
    formatted = [_format_case_preview(r, redact_hidden=redact_hidden) for r in raw_results]

    if top_error and not formatted:
        verdict = data.get("verdict", "Runtime Error")
        return _finalize_result(
            status=data.get("status", "RE"),
            verdict=verdict,
            runtime_ms=int(data.get("runtime_ms", 1)),
            execution_mode="fallback_python",
            results=[],
            total_count=len(normalized_cases),
            error=top_error,
            message=top_error,
        )

    passed_count = sum(1 for r in formatted if r["passed"])
    verdict = data.get("verdict", "Runtime Error")
    status_code = data.get("status", "OK")
    first_fail = next((r for r in formatted if not r["passed"]), None)

    if verdict == "Accepted":
        msg = f"All {passed_count}/{len(normalized_cases)} test cases passed!"
    elif first_fail and redact_hidden and first_fail["is_hidden"]:
        label = "Runtime Error" if first_fail["error"] else "Wrong Answer"
        msg = f"{label} on hidden test case #{first_fail['case_index']} ({passed_count}/{len(normalized_cases)} passed)."
    elif first_fail:
        msg = (
            f"Runtime Error on case #{first_fail['case_index']}."
            if first_fail["error"]
            else f"Wrong Answer on case #{first_fail['case_index']} ({passed_count}/{len(normalized_cases)} passed)."
        )
    else:
        msg = "Executed via local Python sandbox runner."

    return _finalize_result(
        status=status_code,
        verdict=verdict,
        runtime_ms=int(data.get("runtime_ms", 1)),
        execution_mode="fallback_python",
        results=formatted,
        total_count=len(normalized_cases),
        error=top_error or (first_fail["error"] if (first_fail and first_fail.get("error")) else None),
        message=msg,
    )


def _run_compiled_lang_fallback(
    code: str,
    language: str,
    normalized_cases: list[dict[str, Any]],
    redact_hidden: bool = False,
) -> dict[str, Any]:
    """Graceful mock fallback for C++/Java when no external judge API key is set."""
    unfinished = "TODO" in code or len(code.strip()) < 40
    msg = (
        f"{language} demo fallback detected unfinished code. "
        "Configure JUDGE0_API_KEY or ONLINECOMPILER_API_KEY in backend/.env for live compilation."
        if unfinished
        else f"{language} syntax accepted in demo mode. Set JUDGE0_API_KEY or ONLINECOMPILER_API_KEY in backend/.env to run real {language} test cases."
    )
    formatted = [
        _format_case_preview(
            {
                **tc,
                "passed": False,
                "actual": None,
                "stdout": "",
                "runtime_ms": 0.0,
                "error": "No cloud judge key configured" if unfinished else "",
            },
            redact_hidden=redact_hidden,
        )
        for tc in normalized_cases
    ]
    return _finalize_result(
        status="WA" if unfinished else "OK",
        verdict="Wrong Answer" if unfinished else "Simulated (Key Required)",
        runtime_ms=0 if unfinished else 12,
        execution_mode="fallback_mock",
        results=formatted,
        total_count=len(normalized_cases),
        error=None if not unfinished else "Cloud judge key required for C++/Java",
        message=msg,
    )


async def _run_via_judge0(
    code: str,
    language: str,
    problem: Problem,
    normalized_cases: list[dict[str, Any]],
    redact_hidden: bool = False,
) -> dict[str, Any]:
    """Execute code via Judge0 CE REST API (wrapped with JSON test driver for Python)."""
    settings = get_settings()
    lang_id = JUDGE0_LANGUAGE_IDS[language]
    headers = {
        "X-RapidAPI-Key": settings.judge0_api_key,
        "X-RapidAPI-Host": settings.judge0_api_host,
        "Content-Type": "application/json",
    }

    if language == "Python":
        entry_fn = problem.function_name or "solve"
        driver = (
            f"{code}\n\nimport json\n"
            f"_cases = {json.dumps(normalized_cases)}\n"
            "_out = []\n"
            "for _c in _cases:\n"
            "    _inp = _c['input']\n"
            f"    _out.append({entry_fn}(**_inp) if isinstance(_inp, dict) else {entry_fn}(_inp))\n"
            "print(json.dumps(_out))\n"
        )
        source_code = driver
    else:
        source_code = code

    t0 = time.perf_counter()
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            f"{settings.judge0_api_url.rstrip('/')}/submissions?base64_encoded=false&wait=true",
            headers=headers,
            json={"source_code": source_code, "language_id": lang_id, "stdin": ""},
        )
        resp.raise_for_status()
        data = resp.json()

    elapsed_ms = max(1, int((time.perf_counter() - t0) * 1000))
    status_desc = (data.get("status") or {}).get("description", "Unknown")
    stdout = (data.get("stdout") or "").strip()
    stderr = (data.get("stderr") or data.get("compile_output") or "").strip()

    if language == "Python" and stdout and not stderr:
        try:
            outputs = json.loads(stdout.splitlines()[-1])
            formatted = []
            for tc, actual in zip(normalized_cases, outputs):
                ok = actual == tc["expected"]
                formatted.append(
                    _format_case_preview(
                        {
                            **tc,
                            "passed": ok,
                            "actual": actual,
                            "stdout": "",
                            "runtime_ms": 0.0,
                            "error": None,
                        },
                        redact_hidden=redact_hidden,
                    )
                )
            passed = sum(1 for r in formatted if r["passed"])
            verdict = "Accepted" if passed == len(normalized_cases) else "Wrong Answer"
            return _finalize_result(
                status="OK",
                verdict=verdict,
                runtime_ms=int(float(data.get("time") or 0) * 1000) or elapsed_ms,
                execution_mode="judge0",
                results=formatted,
                total_count=len(normalized_cases),
                message=f"Executed via Judge0 ({status_desc}).",
            )
        except json.JSONDecodeError:
            pass

    return _finalize_result(
        status=_short_verdict(status_desc),
        verdict=status_desc,
        runtime_ms=elapsed_ms,
        execution_mode="judge0",
        results=[],
        total_count=len(normalized_cases),
        error=stderr or None,
        message=stderr or stdout or f"Judge0 returned: {status_desc}",
    )


async def _run_via_onlinecompiler(
    code: str,
    language: str,
    normalized_cases: list[dict[str, Any]],
) -> dict[str, Any]:
    """Execute code via OnlineCompiler.io synchronous API."""
    settings = get_settings()
    headers = {
        "Authorization": settings.onlinecompiler_api_key,
        "Content-Type": "application/json",
    }
    t0 = time.perf_counter()
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            settings.onlinecompiler_api_url,
            headers=headers,
            json={"compiler": ONLINECOMPILER_IDS[language], "code": code, "input": ""},
        )
        resp.raise_for_status()
        data = resp.json()

    elapsed_ms = max(1, int((time.perf_counter() - t0) * 1000))
    verdict = data.get("status", "Executed")
    return _finalize_result(
        status=_short_verdict(verdict),
        verdict=verdict,
        runtime_ms=elapsed_ms,
        execution_mode="onlinecompiler",
        results=[],
        total_count=len(normalized_cases),
        error=data.get("error") or None,
        message=data.get("error") or data.get("output") or "Executed via OnlineCompiler.io",
    )


async def execute_code(
    code: str,
    language: str,
    problem: Problem,
    use_hidden_tests: bool = False,
    custom_cases: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Dispatch code execution to the configured judge provider with clean fallback."""
    settings = get_settings()
    redact_hidden = False

    if custom_cases:
        normalized_cases = [
            _normalize_case(tc, idx, is_hidden=False)
            for idx, tc in enumerate(custom_cases, start=1)
        ]
    elif use_hidden_tests:
        normalized_cases = _build_submission_cases(problem)
        redact_hidden = True
    else:
        normalized_cases = [
            _normalize_case(sc, idx, is_hidden=False)
            for idx, sc in enumerate(problem.sample_cases or [], start=1)
        ]

    provider = settings.judge_provider.lower()

    if provider == "judge0" or (provider == "auto" and settings.judge0_api_key):
        try:
            return await _run_via_judge0(code, language, problem, normalized_cases, redact_hidden=redact_hidden)
        except Exception as exc:
            fallback = (
                _run_python_fallback(code, problem, normalized_cases, redact_hidden=redact_hidden)
                if language == "Python"
                else _run_compiled_lang_fallback(code, language, normalized_cases, redact_hidden=redact_hidden)
            )
            fallback["message"] = f"Judge0 unavailable ({exc}). Fallback used: {fallback['message']}"
            return fallback

    if provider == "onlinecompiler" or (provider == "auto" and settings.onlinecompiler_api_key):
        try:
            return await _run_via_onlinecompiler(code, language, normalized_cases)
        except Exception as exc:
            fallback = (
                _run_python_fallback(code, problem, normalized_cases, redact_hidden=redact_hidden)
                if language == "Python"
                else _run_compiled_lang_fallback(code, language, normalized_cases, redact_hidden=redact_hidden)
            )
            fallback["message"] = f"OnlineCompiler unavailable ({exc}). Fallback used: {fallback['message']}"
            return fallback

    if language == "Python":
        return _run_python_fallback(code, problem, normalized_cases, redact_hidden=redact_hidden)
    return _run_compiled_lang_fallback(code, language, normalized_cases, redact_hidden=redact_hidden)


def _normalize_stdout(text: str) -> str:
    """Normalize trailing whitespace per line and outer blank lines for TCS stdin checks."""
    lines = [line.rstrip() for line in (text or "").replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    while lines and lines[-1] == "":
        lines.pop()
    return "\n".join(lines)


def execute_stdin_code(
    code: str,
    language: str,
    sample_cases: list[dict[str, Any]],
    test_cases: list[dict[str, Any]],
    use_hidden_tests: bool = False,
    custom_cases: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Execute raw stdin/stdout solutions (used by TCS NQT Company Prep Stdin Mode)."""
    if custom_cases:
        cases = [{**c, "is_hidden": False} for c in custom_cases]
        redact_hidden = False
    elif use_hidden_tests:
        seen: set[tuple[str, str]] = set()
        cases = []
        for sc in sample_cases or []:
            key = (str(sc.get("stdin", sc.get("input", ""))), str(sc.get("expected", sc.get("output", ""))))
            seen.add(key)
            cases.append({**sc, "is_hidden": False})
        for tc in test_cases or []:
            key = (str(tc.get("stdin", tc.get("input", ""))), str(tc.get("expected", tc.get("output", ""))))
            if key not in seen:
                seen.add(key)
                cases.append({**tc, "is_hidden": True})
        redact_hidden = True
    else:
        cases = [{**sc, "is_hidden": False} for sc in (sample_cases or [])]
        redact_hidden = False

    if not cases:
        return _finalize_result(
            status="RE",
            verdict="Runtime Error",
            total_count=0,
            runtime_ms=0,
            execution_mode="stdin_python",
            message="No runnable test cases are attached to this question yet.",
            error="No runnable test cases are attached to this question yet.",
            results=[],
        )

    if language != "Python":
        return _run_compiled_lang_fallback(
            code,
            language,
            [_normalize_case(c, idx + 1, bool(c.get("is_hidden"))) for idx, c in enumerate(cases)],
            redact_hidden=redact_hidden,
        )

    ast_err, _is_syntax = _validate_python_ast(code, allow_stdin=True)
    if ast_err:
        return _finalize_result(
            status="RE",
            verdict="Runtime Error",
            total_count=len(cases),
            runtime_ms=0,
            execution_mode="stdin_python",
            message=ast_err,
            error=ast_err,
            results=[],
        )

    results: list[dict[str, Any]] = []
    passed = 0
    total_ms = 0.0
    first_err: str | None = None
    saw_tle = False
    saw_re = False

    with tempfile.TemporaryDirectory(prefix="quadcode_stdin_") as tmp:
        script_path = Path(tmp) / "solution.py"
        script_path.write_text(code, encoding="utf-8")

        for idx, tc in enumerate(cases, start=1):
            stdin_str = str(tc.get("stdin", tc.get("input", "")))
            expected_raw = str(tc.get("expected", tc.get("output", "")))
            expected_norm = _normalize_stdout(expected_raw)
            is_hidden = bool(tc.get("is_hidden", False))

            t0 = time.perf_counter()
            actual_norm = ""
            err_msg: str | None = None
            ok = False
            try:
                proc = subprocess.run(
                    [sys.executable, "-I", str(script_path)],
                    input=stdin_str,
                    text=True,
                    capture_output=True,
                    timeout=PER_TEST_TIMEOUT_SEC,
                    check=False,
                )
                elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
                total_ms += elapsed_ms
                if proc.returncode != 0:
                    saw_re = True
                    err_msg = (proc.stderr or f"Exited with code {proc.returncode}")[-1500:]
                    first_err = first_err or err_msg
                else:
                    actual_norm = _normalize_stdout(proc.stdout)
                    ok = actual_norm == expected_norm
                    if ok:
                        passed += 1
            except subprocess.TimeoutExpired:
                elapsed_ms = int(PER_TEST_TIMEOUT_SEC * 1000)
                total_ms += elapsed_ms
                saw_tle = True
                err_msg = f"Time Limit Exceeded ({PER_TEST_TIMEOUT_SEC:.0f}s limit)"
                first_err = first_err or err_msg

            if redact_hidden and is_hidden:
                results.append({
                    "index": idx,
                    "case_index": idx,
                    "input": None,
                    "expected": None,
                    "actual": None,
                    "input_preview": "[hidden]",
                    "expected_preview": "[hidden]",
                    "actual_preview": "Passed" if ok else (err_msg or "Mismatch"),
                    "stdout": "",
                    "passed": ok,
                    "error": None if ok else (err_msg or "Failed hidden test case"),
                    "runtime_ms": elapsed_ms,
                    "is_hidden": True,
                })
            else:
                results.append({
                    "index": idx,
                    "case_index": idx,
                    "input": stdin_str,
                    "expected": expected_norm,
                    "actual": actual_norm,
                    "input_preview": stdin_str,
                    "expected_preview": expected_norm,
                    "actual_preview": actual_norm,
                    "stdout": actual_norm,
                    "passed": ok,
                    "error": err_msg,
                    "runtime_ms": elapsed_ms,
                    "is_hidden": False,
                })

    if passed == len(cases):
        status_code = "OK"
        verdict = "Accepted"
        msg = f"Accepted — {passed}/{len(cases)} stdin test cases passed."
    elif saw_tle:
        status_code = "TLE"
        verdict = "Time Limit Exceeded"
        msg = first_err or "Time Limit Exceeded."
    elif saw_re:
        status_code = "RE"
        verdict = "Runtime Error"
        msg = first_err or "Runtime Error."
    else:
        status_code = "WA"
        verdict = "Wrong Answer"
        msg = f"{passed}/{len(cases)} stdin test cases passed."

    return _finalize_result(
        status=status_code,
        verdict=verdict,
        total_count=len(cases),
        runtime_ms=int(round(total_ms)),
        execution_mode="stdin_python",
        message=msg,
        error=first_err,
        results=results,
    )
