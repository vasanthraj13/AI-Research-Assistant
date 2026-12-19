import re
from collections import Counter
from pathlib import Path

from pypdf import PdfReader


def _clean_page_text(raw_text):
    text = raw_text or ''
    # Join words split across line breaks with hyphens
    text = re.sub(r'(\w)-\s*\n\s*(\w)', r'\1\2', text)
    # Normalize line endings
    text = text.replace('\r\n', '\n').replace('\r', '\n')
    # Replace single line wraps inside paragraphs with spaces while preserving paragraph breaks
    lines = [line.strip() for line in text.split('\n')]
    cleaned_lines = []
    for line in lines:
        if not line:
            cleaned_lines.append('')
        elif cleaned_lines and cleaned_lines[-1] and not re.search(r'[.!?:]$', cleaned_lines[-1]):
            cleaned_lines[-1] = f'{cleaned_lines[-1]} {line}'
        else:
            cleaned_lines.append(line)
    text = '\n'.join(cleaned_lines)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()


def _detect_section(text):
    for line in (text or '').split('\n'):
        candidate = line.strip()
        if not candidate or len(candidate) > 80:
            continue
        if re.match(r'^(\d+(\.\d+)*\.?\s+)?[A-Z][A-Za-z0-9\s\-/&:]{2,60}$', candidate):
            return candidate
    return 'General'


def _strip_repeated_headers_footers(raw_pages):
    if len(raw_pages) < 3:
        return raw_pages
    first_lines = Counter()
    last_lines = Counter()
    split_pages = []
    for text in raw_pages:
        lines = [line.strip() for line in (text or '').splitlines() if line.strip()]
        split_pages.append(lines)
        if lines:
            first_lines[lines[0]] += 1
            last_lines[lines[-1]] += 1

    threshold = max(2, len(raw_pages) // 2)
    repeated_headers = {line for line, count in first_lines.items() if count >= threshold and len(line) < 120}
    repeated_footers = {line for line, count in last_lines.items() if count >= threshold and len(line) < 120}

    cleaned = []
    for lines in split_pages:
        if lines and lines[0] in repeated_headers:
            lines = lines[1:]
        if lines and lines[-1] in repeated_footers:
            lines = lines[:-1]
        # Remove standalone page numbers
        lines = [l for l in lines if not re.match(r'^(page\s+)?\d+(\s+of\s+\d+)?$', l.lower())]
        cleaned.append('\n'.join(lines))
    return cleaned


def load_pdf_pages(path):
    path = Path(path)
    if not path.exists():
        return []
    try:
        reader = PdfReader(str(path))
        raw_pages = [(page.extract_text() or '').strip() for page in reader.pages]
        stripped_pages = _strip_repeated_headers_footers(raw_pages)
        pages = []
        for index, raw_text in enumerate(stripped_pages):
            cleaned = _clean_page_text(raw_text)
            pages.append({
                'page': index + 1,
                'text': cleaned,
                'section': _detect_section(cleaned),
            })
        return pages
    except Exception:
        return []


def load_pdf(path):
    return '\n'.join(page['text'] for page in load_pdf_pages(path))
