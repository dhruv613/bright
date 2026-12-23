"""Policy-compliant PostgreSQL driver bootstrap for Windows & Linux.

On Windows environments where Application Control blocks unsigned
``psycopg_binary._psycopg`` DLLs, ``psycopg`` 3 supports a pure-Python ``libpq``
binding via ``ctypes`` when ``PSYCOPG_IMPL=python`` is set and ``libpq.dll``
is available on the DLL search path (for example from the local ``pgserver``
PostgreSQL 16.2 distribution).

On Linux / serverless environments (such as Vercel), this helper is a no-op so
``psycopg-binary`` can load natively.
"""
from __future__ import annotations

import importlib.util
import os
import sys
from pathlib import Path

_BOOTSTRAPPED = False
_DLL_HANDLES: list[object] = []


def _find_pgserver_bin() -> Path | None:
    env_dir = os.environ.get("LIBPQ_DIR")
    if env_dir:
        candidate = Path(env_dir)
        if (candidate / "libpq.dll").exists():
            return candidate

    spec = importlib.util.find_spec("pgserver")
    if spec and spec.submodule_search_locations:
        for loc in spec.submodule_search_locations:
            candidate = Path(loc) / "pginstall" / "bin"
            if (candidate / "libpq.dll").exists():
                return candidate
    return None


def bootstrap_pg_driver() -> None:
    """Configure pure-Python psycopg + bundled libpq on Windows before imports."""
    global _BOOTSTRAPPED
    if _BOOTSTRAPPED:
        return
    _BOOTSTRAPPED = True

    if sys.platform != "win32":
        return

    bin_dir = _find_pgserver_bin()
    if bin_dir is not None:
        bin_str = str(bin_dir)
        current_path = os.environ.get("PATH", "")
        if bin_str.lower() not in current_path.lower():
            os.environ["PATH"] = f"{bin_str}{os.pathsep}{current_path}"
        if hasattr(os, "add_dll_directory"):
            try:
                _DLL_HANDLES.append(os.add_dll_directory(bin_str))
            except OSError:
                pass
        os.environ.setdefault("PSYCOPG_IMPL", "python")
