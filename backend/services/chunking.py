import re


def chunk_text(text, size=500):
    cleaned = re.sub(r"\s+", " ", text or "").strip()
    if not cleaned:
        return []
    return [cleaned[i:i + size] for i in range(0, len(cleaned), size)]


def chunk_pages(pages, size=700):
    chunks = []
    for page in pages:
        page_text = re.sub(r'\s+', ' ', page.get('text', '')).strip()
        if not page_text:
            continue
        for index in range(0, len(page_text), size):
            chunks.append({
                'text': page_text[index:index + size],
                'page': page.get('page', 1),
                'chunk_index': len(chunks),
            })
    return chunks
