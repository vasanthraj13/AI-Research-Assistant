import re


def _tokenize(text):
    return (text or '').split()


def _detect_heading(text, fallback='General'):
    for line in (text or '').split('\n'):
        candidate = line.strip()
        if not candidate or len(candidate) > 80:
            continue
        if re.match(
            r'^(abstract|introduction|background|related work|methodology|methods|experiments?|results?|discussion|limitations?|conclusion|references|\d+(\.\d+)*\.?\s+[A-Z].*)$',
            candidate,
            re.IGNORECASE,
        ):
            return candidate
    return fallback


def chunk_text(text, size=600, overlap=80):
    """Split text into overlapping token windows (default 600 tokens, 80 token overlap ~13%)."""
    cleaned = re.sub(r'\s+', ' ', text or '').strip()
    if not cleaned:
        return []
    tokens = _tokenize(cleaned)
    if len(tokens) <= size:
        return [cleaned]
    step = max(1, size - overlap)
    chunks = []
    for start in range(0, len(tokens), step):
        window = tokens[start:start + size]
        if not window:
            break
        chunks.append(' '.join(window))
        if start + size >= len(tokens):
            break
    return chunks


def chunk_pages(pages, size=600, overlap=80, source_file=''):
    """Chunk parsed pages into 500-800 token windows with 10-15% overlap and metadata."""
    chunks = []
    current_section = 'General'
    step = max(1, size - overlap)

    for page in pages:
        raw_text = (page.get('text') or '').strip()
        if not raw_text:
            continue
        current_section = page.get('section') or _detect_heading(raw_text, current_section)
        normalized = re.sub(r'\s+', ' ', raw_text).strip()
        tokens = _tokenize(normalized)
        if not tokens:
            continue

        for start in range(0, len(tokens), step):
            window = tokens[start:start + size]
            if not window:
                break
            chunk_str = ' '.join(window)
            chunks.append({
                'text': chunk_str,
                'page': page.get('page', 1),
                'section': current_section,
                'source_file': source_file or page.get('source_file', ''),
                'token_count': len(window),
                'chunk_index': len(chunks),
            })
            if start + size >= len(tokens):
                break
    return chunks
