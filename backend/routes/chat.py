import re

from flask import Blueprint, jsonify, request

from services.document_store import get_latest_document_text, get_latest_document_name

chat_bp = Blueprint('chat', __name__)


@chat_bp.post('/')
def chat():
    payload = request.get_json(silent=True) or {}
    prompt = (payload.get('prompt') or '').strip()

    if not prompt:
        return jsonify({
            'reply': 'I can help with research analysis, document summarization, and paper comparison. Ask me anything about your uploaded content.',
            'action': 'welcome',
            'topic': 'research assistant'
        })

    tokens = re.findall(r"[a-zA-Z0-9]+", prompt.lower())
    topic = ' '.join(tokens[:6]) or 'your research'
    context = get_latest_document_text()
    document_name = get_latest_document_name()

    if context:
        if 'summarize' in tokens:
            action = 'summarization'
            reply = f"I reviewed the uploaded document {document_name or 'content'} and can summarize the main findings into a concise executive brief."
        elif 'compare' in tokens:
            action = 'comparison'
            reply = f"I can compare the uploaded material against another document and highlight shared themes, differences, and major insights."
        elif 'upload' in tokens or 'document' in tokens:
            action = 'document analysis'
            reply = f"The uploaded document is ready for analysis. I can extract themes, key points, and research direction from {document_name or 'the file'}."
        else:
            action = 'research assistance'
            reply = f"I can help analyze '{topic}' using the uploaded research content and turn it into a clear research summary."
    else:
        action = 'research assistance'
        reply = 'Upload a research document first so I can analyze it properly and provide a useful answer.'

    return jsonify({
        'reply': reply,
        'action': action,
        'topic': topic,
        'status': 'ready'
    })
