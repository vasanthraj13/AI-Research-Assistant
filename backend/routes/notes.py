from flask import Blueprint, jsonify, request

from services.document_store import list_notes, save_note


notes_bp = Blueprint('notes', __name__)


@notes_bp.get('/')
def notes():
    return jsonify({'notes': list_notes(request.args.get('user_email'))})


@notes_bp.post('/')
def create_note():
    payload = request.get_json(silent=True) or {}
    title = (payload.get('title') or '').strip()
    content = (payload.get('content') or '').strip()
    if not title or not content:
        return jsonify({'error': 'A note title and content are required.'}), 400
    note = save_note(title, content, payload.get('document_id'), payload.get('user_email'))
    return jsonify({'note': note, 'status': 'saved'}), 201
