from services.security import sanitize_filename, sanitize_name, validate_email, validate_password


def test_email_validation_rejects_invalid_format():
    assert not validate_email('invalid-email')
    assert validate_email('student@example.com')


def test_password_validation_requires_strength():
    assert not validate_password('weakpass')
    assert validate_password('Secure123')


def test_sanitization_removes_dangerous_chars():
    assert sanitize_name('Asha <script>') == 'Asha script'
    assert sanitize_filename('report.pdf') == 'report.pdf'
