import hashlib
import time
from collections import OrderedDict

from services.chunking import chunk_text
from services.document_store import get_document_chunks, list_documents, save_conversation
from services.llm import generate_answer
from services.retriever import retrieve, retrieve_chunks


MAX_CACHE_SIZE = 128
_QUERY_CACHE = OrderedDict()


def _make_cache_key(query, document_ids, context, history=None):
    normalized_query = ' '.join((query or '').strip().lower().split())
    sorted_ids = ','.join(sorted(str(d) for d in (document_ids or [])))
    ctx_hash = hashlib.sha256((context or '').encode('utf-8')).hexdigest()[:16]
    hist_flag = str(len(history or []))
    return f'{normalized_query}|{sorted_ids}|{ctx_hash}|{hist_flag}'


def clear_rag_cache():
    _QUERY_CACHE.clear()


def _expand_followup_query(query, history):
    """Enrich short follow-up questions with context from the previous user turn."""
    q = (query or '').strip()
    if not history or len(q.split()) > 6:
        return q
    last_user = next(
        ((t.get('content') or '').strip() for t in reversed(history) if t.get('role') == 'user'),
        '',
    )
    if not last_user:
        return q
    return f'{last_user} {q}'


def run_rag(query, context='', document_ids=None, user_email=None, history=None):
    start_time = time.perf_counter()
    cache_key = _make_cache_key(query, document_ids, context, history)

    if not history and cache_key in _QUERY_CACHE:
        cached = _QUERY_CACHE[cache_key]
        _QUERY_CACHE.move_to_end(cache_key)
        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
        pipeline = dict(cached['pipeline'], cache_hit=True, latency_ms=elapsed_ms)
        return dict(cached, pipeline=pipeline)

    search_query = _expand_followup_query(query, history)
    ranked_chunks = []
    citations = []
    total_candidates = 0

    if document_ids or not context:
        chunks = get_document_chunks(document_ids)
        total_candidates = min(len(chunks), 15)
        ranked_chunks = retrieve_chunks(chunks, search_query, candidate_limit=15, limit=5)
        docs = [chunk['text'] for chunk in ranked_chunks]
        names = {document['id']: document['title'] for document in list_documents()}
        for chunk in ranked_chunks:
            citations.append({
                'document_id': chunk['document_id'],
                'title': names.get(chunk['document_id'], 'Research document'),
                'source_file': chunk.get('source_file', ''),
                'section': chunk.get('section', 'General'),
                'page': chunk['page'],
                'chunk': chunk['text'],
                'score': chunk['score'],
                'vector_score': chunk.get('vector_score', 0.0),
                'bm25_score': chunk.get('bm25_score', 0.0),
                'rerank_score': chunk.get('rerank_score', chunk['score']),
            })
        chunk_count = len(chunks)
    else:
        raw_chunks = chunk_text(context or '', size=600, overlap=80)
        docs = retrieve('\n'.join(raw_chunks), search_query)
        total_candidates = len(raw_chunks)
        chunk_count = len(raw_chunks)

    answer = generate_answer(query, docs, history=history)

    if user_email is not None:
        save_conversation(query, answer, citations, user_email)

    elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
    result = {
        'answer': answer,
        'chunk_count': chunk_count,
        'retrieved_docs': docs,
        'citations': citations,
        'pipeline': {
            'backend': 'FastAPI',
            'chunk_window': '600 tokens (80 overlap)',
            'hybrid_candidates': total_candidates,
            'reranked_count': len(ranked_chunks) if ranked_chunks else len(docs),
            'search_mode': 'Vector + BM25 Hybrid',
            'reranker': 'Cross-Encoder Re-Ranker',
            'cache_hit': False,
            'latency_ms': elapsed_ms,
        },
    }

    if not history:
        _QUERY_CACHE[cache_key] = result
        if len(_QUERY_CACHE) > MAX_CACHE_SIZE:
            _QUERY_CACHE.popitem(last=False)

    return result
