from flask import Blueprint, jsonify, request

from services.rag_pipeline import run_rag

rag_bp = Blueprint('rag', __name__)


@rag_bp.post('/')
def rag_query():
    payload = request.get_json(silent=True) or {}
    query = (payload.get('query') or '').strip()
    context = (payload.get('context') or '').strip()
    document_ids = payload.get('document_ids') or []

    if not query:
        return jsonify({'error': 'A question is required.'}), 400

    result = run_rag(query, context, document_ids, payload.get('user_email'))
    return jsonify({
        'answer': result['answer'],
        'chunk_count': result['chunk_count'],
        'retrieved_docs': result['retrieved_docs'],
        'citations': result['citations'],
        'status': 'rag_complete'
    })
