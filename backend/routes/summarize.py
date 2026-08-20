import re

from flask import Blueprint, jsonify, request

from services.document_store import get_document, get_latest_document_text

summarize_bp = Blueprint('summarize', __name__)


@summarize_bp.post('/')
def summarize():
    payload = request.get_json(silent=True) or {}
    text = (payload.get('text') or '').strip()

    if payload.get('document_id'):
        document = get_document(payload['document_id'])
        text = document['text'] if document else ''

    if not text:
        text = get_latest_document_text()

    if not text:
        return jsonify({
            'summary': 'No content provided. Add source text or upload a document to generate an executive summary.',
            'word_count': 0
        })

    sentences = re.split(r'(?<=[.!?])\s+', text)
    selected = [s.strip() for s in sentences if s.strip()][:3]
    if not selected:
        selected = [text[:220]]

    summary = ' '.join(selected)
    if len(summary) > 420:
        summary = summary[:417].rstrip() + '...'

    return jsonify({
        'summary': summary,
        'word_count': len(text.split()),
        'status': 'summarized'
    })
