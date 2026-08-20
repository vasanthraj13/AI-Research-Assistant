import re

from flask import Blueprint, jsonify, request

from services.document_store import get_document

compare_bp = Blueprint('compare', __name__)


@compare_bp.post('/')
def compare():
    payload = request.get_json(silent=True) or {}
    left = (payload.get('left') or '').strip()
    right = (payload.get('right') or '').strip()

    if payload.get('left_document_id'):
        document = get_document(payload['left_document_id'])
        left = document['text'] if document else ''
    if payload.get('right_document_id'):
        document = get_document(payload['right_document_id'])
        right = document['text'] if document else ''

    if not left or not right:
        return jsonify({
            'comparison': {
                'left_length': len(left),
                'right_length': len(right),
                'message': 'Add content on both sides to compare the documents.',
                'shared_terms': []
            }
        })

    left_terms = set(re.findall(r"[a-zA-Z0-9]+", left.lower()))
    right_terms = set(re.findall(r"[a-zA-Z0-9]+", right.lower()))
    overlap = sorted(left_terms & right_terms)
    left_only = sorted(left_terms - right_terms)[:8]
    right_only = sorted(right_terms - left_terms)[:8]

    message = (
        'The documents share several core themes and also contain distinct ideas. '
        'Use the shared terms as common ground and the unique terms as differentiators.'
    )

    return jsonify({
        'comparison': {
            'left_length': len(left.split()),
            'right_length': len(right.split()),
            'shared_terms': overlap[:12],
            'left_only_terms': left_only,
            'right_only_terms': right_only,
            'message': message,
            'status': 'compared'
        }
    })
