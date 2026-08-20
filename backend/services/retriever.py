import re
import math

from services.embedding import create_embedding


def retrieve(context, query):
    if not context:
        return []

    query_terms = set(re.findall(r"[a-zA-Z0-9]+", (query or '').lower()))
    context_text = (context or '').lower()
    scored = []

    for chunk in context.split('\n'):
        if not chunk.strip():
            continue
        chunk_terms = set(re.findall(r"[a-zA-Z0-9]+", chunk.lower()))
        score = len(query_terms & chunk_terms)
        if score > 0:
            scored.append((score, chunk.strip()))

    scored.sort(key=lambda item: item[0], reverse=True)
    return [chunk for _, chunk in scored[:3]]


def retrieve_chunks(chunks, query, limit=5):
    query_terms = set(re.findall(r'[a-zA-Z0-9]+', (query or '').lower()))
    query_vector = create_embedding(query).get('vector', [])
    ranked = []
    for chunk in chunks:
        text = chunk.get('text', '')
        terms = set(re.findall(r'[a-zA-Z0-9]+', text.lower()))
        lexical = len(query_terms & terms) / max(len(query_terms), 1)
        vector = chunk.get('embedding', [])
        semantic = sum(left * right for left, right in zip(query_vector, vector))
        ranked.append((0.65 * lexical + 0.35 * semantic, chunk))
    ranked.sort(key=lambda item: item[0], reverse=True)
    return [dict(chunk, score=round(score, 4)) for score, chunk in ranked[:limit] if score > 0]
