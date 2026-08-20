import re
from pathlib import Path


EMAIL_PATTERN = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')


def validate_email(email: str) -> bool:
    return bool(EMAIL_PATTERN.match(email or ''))


def validate_password(password: str) -> bool:
    if not password or len(password) < 8:
        return False
    has_upper = any(char.isupper() for char in password)
    has_lower = any(char.islower() for char in password)
    has_digit = any(char.isdigit() for char in password)
    return has_upper and has_lower and has_digit


def sanitize_name(name: str) -> str:
    return re.sub(r'[^A-Za-z0-9 _.-]', '', (name or '').strip())[:80]


def sanitize_filename(filename: str) -> str:
    if not filename:
        return 'uploaded_file'
    original_name = Path(filename).name
    suffix = Path(original_name).suffix.lower()
    base_name = re.sub(r'[^A-Za-z0-9._-]', '', original_name)
    if not base_name:
        base_name = 'uploaded_file'
    if suffix:
        base_name = base_name[:-len(suffix)] if base_name.endswith(suffix) else base_name
    return (base_name[:120] + suffix) if base_name else 'uploaded_file'
