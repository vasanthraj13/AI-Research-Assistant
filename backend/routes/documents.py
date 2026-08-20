from flask import Blueprint, jsonify, request

from services.document_store import get_document, list_documents


documents_bp = Blueprint('documents', __name__)


@documents_bp.get('/')
def documents():
    return jsonify({'documents': list_documents(request.args.get('search', ''))})


@documents_bp.get('/<document_id>')
def document(document_id):
    result = get_document(document_id)
    if not result:
        return jsonify({'error': 'Document not found.'}), 404
    return jsonify({'document': result})
