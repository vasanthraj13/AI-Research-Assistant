from pathlib import Path

from pypdf import PdfReader


def load_pdf_pages(path):
    path = Path(path)
    if not path.exists():
        return []
    try:
        reader = PdfReader(str(path))
        return [
            {'page': index + 1, 'text': (page.extract_text() or '').strip()}
            for index, page in enumerate(reader.pages)
        ]
    except Exception:
        return []


def load_pdf(path):
    return '\n'.join(page['text'] for page in load_pdf_pages(path))
