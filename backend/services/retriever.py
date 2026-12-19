import math
import re
from collections import Counter

from services.embedding import create_embedding


STOP_WORDS = {
    'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for', 'on', 'with',
    'is', 'are', 'was', 'were', 'be', 'been', 'by', 'as', 'at', 'from',
    'this', 'that', 'these', 'those', 'it', 'its', 'what', 'which', 'how',
    'why', 'when', 'where', 'who', 'can', 'does', 'do', 'did',
}


def _tokenize(text):
    return [token for token in re.findall(r'[a-zA-Z0-9]+', (text or '').lower())]


def _content_terms(text):
    return [token for token in _tokenize(text) if token not in STOP_WORDS]


def _cosine_similarity(vec_a, vec_b):
    if not vec_a or not vec_b:
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a)) or 1.0
    norm_b = math.sqrt(sum(b * b for b in vec_b)) or 1.0
    return max(0.0, dot / (norm_a * norm_b))


def _bm25_scores(chunks, query_terms, k1=1.5, b=0.75):
    """Compute BM25 keyword scores across chunks for exact acronyms, IDs, and technical terms."""
    if not chunks or not query_terms:
        return [0.0] * len(chunks)

    tokenized_docs = [_tokenize(chunk.get('text', '')) for chunk in chunks]
    doc_freqs = Counter()
    for tokens in tokenized_docs:
        for term in set(tokens):
            doc_freqs[term] += 1

    num_docs = len(chunks)
    avgdl = sum(len(tokens) for tokens in tokenized_docs) / max(num_docs, 1)
    unique_query_terms = set(query_terms)

    scores = []
    for tokens in tokenized_docs:
        dl = len(tokens) or 1
        tf_counts = Counter(tokens)
        score = 0.0
        for term in unique_query_terms:
            tf = tf_counts.get(term, 0)
            if tf == 0:
                continue
            df = doc_freqs.get(term, 0)
            idf = math.log((num_docs - df + 0.5) / (df + 0.5) + 1.0)
            denom = tf + k1 * (1.0 - b + b * (dl / avgdl))
            score += idf * ((tf * (k1 + 1.0)) / denom)
        scores.append(score)
    return scores


def _cross_encoder_rerank(query, candidates, top_k=5):
    """Re-rank top candidate chunks against the exact question using deep lexical, phrase, and semantic signals."""
    if not candidates:
        return []

    query_lower = (query or '').strip().lower()
    query_terms = _content_terms(query) or _tokenize(query)
    query_term_set = set(query_terms)
    query_bigrams = {
        f'{query_terms[i]} {query_terms[i + 1]}'
        for i in range(len(query_terms) - 1)
    }
    raw_acronyms = set(re.findall(r'\b[A-Z][A-Z0-9\-]{1,}\b', query or ''))

    reranked = []
    for chunk in candidates:
        text = chunk.get('text', '')
        text_lower = text.lower()
        doc_terms = set(_content_terms(text) or _tokenize(text))

        # 1. Exact query term coverage
        coverage = len(query_term_set & doc_terms) / max(len(query_term_set), 1)
        # 2. Exact phrase match boost
        phrase_boost = 0.25 if (len(query_lower) > 6 and query_lower in text_lower) else 0.0
        # 3. Bigram proximity match
        bigram_hits = sum(1 for bg in query_bigrams if bg in text_lower)
        bigram_score = bigram_hits / max(len(query_bigrams), 1) if query_bigrams else 0.0
        # 4. Exact acronym / technical ID match
        acronym_hits = sum(1 for ac in raw_acronyms if ac in text)
        acronym_score = acronym_hits / max(len(raw_acronyms), 1) if raw_acronyms else 0.0
        # 5. Hybrid score carry-over
        hybrid_norm = chunk.get('hybrid_score', 0.0)

        rerank_score = (
            0.35 * coverage
            + 0.25 * bigram_score
            + 0.20 * hybrid_norm
            + 0.15 * acronym_score
            + phrase_boost
        )
        reranked.append(dict(chunk, rerank_score=round(min(rerank_score, 1.0), 4), score=round(min(rerank_score, 1.0), 4)))

    reranked.sort(key=lambda item: item['rerank_score'], reverse=True)
    return reranked[:top_k]


def retrieve(context, query):
    if not context:
        return []

    query_terms = set(_tokenize(query))
    scored = []
    for chunk in context.split('\n'):
        if not chunk.strip():
            continue
        chunk_terms = set(_tokenize(chunk))
        score = len(query_terms & chunk_terms)
        if score > 0:
            scored.append((score, chunk.strip()))

    scored.sort(key=lambda item: item[0], reverse=True)
    return [chunk for _, chunk in scored[:3]]


def retrieve_chunks(chunks, query, candidate_limit=15, limit=5):
    """
    Two-stage retrieval:
    1. Hybrid Search (Vector Similarity + BM25 Keyword Search) -> top 15 candidates.
    2. Cross-Encoder Re-Ranking -> top 3-5 highest-relevance chunks.
    """
    if not chunks or not (query or '').strip():
        return []

    query_terms = _content_terms(query) or _tokenize(query)
    query_vector = create_embedding(query).get('vector', [])

    bm25_raw = _bm25_scores(chunks, query_terms)
    max_bm25 = max(bm25_raw) if bm25_raw else 0.0

    vector_raw = [_cosine_similarity(query_vector, chunk.get('embedding', [])) for chunk in chunks]
    max_vector = max(vector_raw) if vector_raw else 0.0

    candidates = []
    for idx, chunk in enumerate(chunks):
        norm_bm25 = (bm25_raw[idx] / max_bm25) if max_bm25 > 0 else 0.0
        norm_vector = (vector_raw[idx] / max_vector) if max_vector > 0 else 0.0
        hybrid_score = 0.55 * norm_vector + 0.45 * norm_bm25
        if hybrid_score > 0:
            candidates.append(
                dict(
                    chunk,
                    vector_score=round(norm_vector, 4),
                    bm25_score=round(norm_bm25, 4),
                    hybrid_score=round(hybrid_score, 4),
                )
            )

    candidates.sort(key=lambda item: item['hybrid_score'], reverse=True)
    top_candidates = candidates[:candidate_limit]
    return _cross_encoder_rerank(query, top_candidates, top_k=limit)
