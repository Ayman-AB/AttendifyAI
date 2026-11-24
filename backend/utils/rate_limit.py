import time
from collections import defaultdict
from typing import Dict, List, Tuple
from fastapi import HTTPException

# Fixed dummy bcrypt hash to equalize timing for unknown/inactive users
DUMMY_BCRYPT_HASH = "$2b$12$eL.as9emsZcAm6JvCgNbTeVCUdvATJt/3G35G7wbbksHyU.LN/CEu"

RATE_LIMIT_MAX_ATTEMPTS = 5
RATE_LIMIT_WINDOW_SECONDS = 300  # 5 minutes

# In-memory storage: (email, ip) -> list of failure timestamps
_failed_attempts: Dict[Tuple[str, str], List[float]] = defaultdict(list)


def _make_key(email: str, client_ip: str) -> Tuple[str, str]:
    return (email.strip().lower(), (client_ip or "").strip())


def check_rate_limit(email: str, client_ip: str) -> None:
    """Raise 429 if failed attempts for (email, client_ip) exceed limit in window."""
    key = _make_key(email, client_ip)
    now = time.time()
    cutoff = now - RATE_LIMIT_WINDOW_SECONDS
    attempts = [t for t in _failed_attempts.get(key, []) if t > cutoff]
    _failed_attempts[key] = attempts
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
    attempts = [t for t in _failed_attempts.get(key, []) if t > cutoff]
    attempts.append(now)
    _failed_attempts[key] = attempts


def reset_failed_attempts(email: str, client_ip: str) -> None:
    """Reset failed attempts count for (email, client_ip) on successful login."""
    key = _make_key(email, client_ip)
    _failed_attempts.pop(key, None)


def clear_all_rate_limits() -> None:
    """Clear all rate limit state (useful for tests)."""
    _failed_attempts.clear()
