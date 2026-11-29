import threading
import time
from typing import Dict, List, Tuple
from fastapi import HTTPException

# Fixed dummy bcrypt hash to equalize timing for unknown/inactive users
DUMMY_BCRYPT_HASH = "$2b$12$eL.as9emsZcAm6JvCgNbTeVCUdvATJt/3G35G7wbbksHyU.LN/CEu"

RATE_LIMIT_MAX_ATTEMPTS = 5
RATE_LIMIT_WINDOW_SECONDS = 300  # 5 minutes
RATE_LIMIT_CLEANUP_EVERY_OPS = 50
RATE_LIMIT_CLEANUP_INTERVAL_SECONDS = 60.0

# In-memory storage: (email, ip) -> list of failure timestamps
_failed_attempts: Dict[Tuple[str, str], List[float]] = {}
_rate_lock = threading.Lock()
_op_count = 0
_last_cleanup = time.time()


def _make_key(email: str, client_ip: str) -> Tuple[str, str]:
    return (email.strip().lower(), (client_ip or "").strip())


def _maybe_purge_expired_locked(now: float) -> None:
    global _op_count, _last_cleanup
    _op_count += 1
    if (
        _op_count < RATE_LIMIT_CLEANUP_EVERY_OPS
        and (now - _last_cleanup) < RATE_LIMIT_CLEANUP_INTERVAL_SECONDS
    ):
        return
    cutoff = now - RATE_LIMIT_WINDOW_SECONDS
    for key, timestamps in list(_failed_attempts.items()):
        active = [t for t in timestamps if t > cutoff]
        if active:
            _failed_attempts[key] = active
        else:
            _failed_attempts.pop(key, None)
    _op_count = 0
    _last_cleanup = now


def check_rate_limit(email: str, client_ip: str) -> None:
    """Raise 429 if failed attempts for (email, client_ip) exceed limit in window."""
    key = _make_key(email, client_ip)
    now = time.time()
    cutoff = now - RATE_LIMIT_WINDOW_SECONDS
    with _rate_lock:
        _maybe_purge_expired_locked(now)
        attempts = [t for t in _failed_attempts.get(key, ()) if t > cutoff]
        if attempts:
            _failed_attempts[key] = attempts
        else:
            _failed_attempts.pop(key, None)
    if len(attempts) >= RATE_LIMIT_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=429,
            detail="Trop de tentatives de connexion échouées. Veuillez réessayer dans 5 minutes.",
        )


def record_failed_attempt(email: str, client_ip: str) -> None:
    """Record a failed login attempt timestamp for (email, client_ip)."""
    key = _make_key(email, client_ip)
    now = time.time()
    cutoff = now - RATE_LIMIT_WINDOW_SECONDS
    with _rate_lock:
        _maybe_purge_expired_locked(now)
        attempts = [t for t in _failed_attempts.get(key, ()) if t > cutoff]
        attempts.append(now)
        _failed_attempts[key] = attempts


def reset_failed_attempts(email: str, client_ip: str) -> None:
    """Reset failed attempts count for (email, client_ip) on successful login."""
    key = _make_key(email, client_ip)
    with _rate_lock:
        _failed_attempts.pop(key, None)


def clear_all_rate_limits() -> None:
    """Clear all rate limit state (useful for tests)."""
    global _op_count, _last_cleanup
    with _rate_lock:
        _failed_attempts.clear()
        _op_count = 0
        _last_cleanup = time.time()
