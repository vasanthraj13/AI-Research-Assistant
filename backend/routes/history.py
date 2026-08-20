from flask import Blueprint, jsonify, request

from services.document_store import list_conversations


history_bp = Blueprint('history', __name__)


@history_bp.get('/')
def history():
    return jsonify({'history': list_conversations(request.args.get('user_email'))})
