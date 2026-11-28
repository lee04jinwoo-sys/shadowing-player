"""Batch English-to-Korean sentence translation via local `claude -p` CLI."""
from __future__ import annotations

import json
import logging
import os
import re
import shutil
import subprocess
import tempfile
from typing import Callable, Optional

logger = logging.getLogger("ShadowingClaudeTranslator")

DEFAULT_CLAUDE_TRANSLATE_MODEL = os.getenv("CLAUDE_TRANSLATE_MODEL", "claude-haiku-5-5")
TIMEOUT_SEC = 120
_FENCE = re.compile(r"^\s*```(?:json)?\s*(.*?)\s*```\s*$", re.DOTALL)


def _default_runner(args: list[str], stdin_text: str, cwd: str, timeout: float):
    proc = subprocess.run(
        args,
        input=stdin_text,
        capture_output=True,
        text=True,
        cwd=cwd,
        timeout=timeout,
    )
    return proc.returncode, proc.stdout, proc.stderr


def _parse_json_text(text: str):
    t = text.strip()
    m = _FENCE.match(t)
    if m:
        t = m.group(1)
    try:
        return json.loads(t, strict=False)
    except json.JSONDecodeError:
        pass
    decoder = json.JSONDecoder(strict=False)
    for i, ch in enumerate(t):
        if ch in "{[":
            try:
                return decoder.raw_decode(t, i)[0]
            except json.JSONDecodeError:
                continue
    raise json.JSONDecodeError(f"no JSON in model answer: {t[:200]!r}", t, 0)


def _translate_chunk(
    chunk: list[str],
    model: str,
    runner: Callable,
) -> list[str]:
    prompt = (
        "Translate each English sentence into natural, concise Korean suitable for an Anki flashcard.\n"
        f"Return ONLY a JSON array of {len(chunk)} Korean strings in the exact same order.\n"
        "Do not include numbering, explanations, or extra keys.\n\n"
        f"Sentences:\n{json.dumps(chunk, ensure_ascii=False)}"
    )
    args = [
        shutil.which("claude") or "claude",
        "-p",
        "--model",
        model,
        "--tools",
        "",
        "--no-session-persistence",
        "--setting-sources",
        "",
        "--output-format",
        "json",
    ]
    try:
        code, out, err = runner(args, prompt, tempfile.gettempdir(), TIMEOUT_SEC)
    except Exception as exc:
        logger.warning("claude CLI invocation failed: %s", exc)
        return [""] * len(chunk)

    if code != 0:
        logger.warning("claude CLI exit %s: %s", code, (err or out).strip()[:200])
        return [""] * len(chunk)

    try:
        envelope = json.loads(out)
        if envelope.get("is_error"):
            logger.warning("claude CLI error: %s", str(envelope.get("result"))[:200])
            return [""] * len(chunk)
        parsed = _parse_json_text(envelope.get("result") or "")
    except Exception as exc:
        logger.warning("claude CLI output parse failed: %s", exc)
        return [""] * len(chunk)

    if not isinstance(parsed, list) or len(parsed) != len(chunk):
        logger.warning(
            "claude CLI returned mismatched list (expected %d, got %s)",
            len(chunk),
            len(parsed) if isinstance(parsed, list) else type(parsed).__name__,
        )
        return [""] * len(chunk)

    return [str(item).strip() for item in parsed]


def translate_sentences_batch(
    sentences: list[str],
    chunk_size: int = 25,
    model: Optional[str] = None,
    runner: Optional[Callable] = None,
) -> list[str]:
    """Translate English sentences into Korean in batches using `claude -p`.

    On any CLI or parsing failure for a chunk, returns empty strings for that chunk
    so downstream Anki Manager can fall back to its own enrichment.
    """
    if not sentences:
        return []
    active_model = model or DEFAULT_CLAUDE_TRANSLATE_MODEL
    active_runner = runner or _default_runner
    results: list[str] = []
    for i in range(0, len(sentences), chunk_size):
        chunk = sentences[i : i + chunk_size]
        results.extend(_translate_chunk(chunk, active_model, active_runner))
    return results
