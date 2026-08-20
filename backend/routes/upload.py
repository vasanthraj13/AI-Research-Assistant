from pathlib import Path

from flask import Blueprint, jsonify, request

from services.chunking import chunk_pages
from services.document_store import save_document
from services.pdf_loader import load_pdf_pages
from services.security import sanitize_filename

upload_bp = Blueprint('upload', __name__)


@upload_bp.post('/')
def upload_file():
    file = request.files.get('file')
    if not file:
        return jsonify({'error': 'No file uploaded'}), 400

    filename = sanitize_filename(file.filename or 'uploaded.pdf')
    upload_dir = Path(__file__).resolve().parents[1] / 'uploads'
    upload_dir.mkdir(parents=True, exist_ok=True)
    file_path = upload_dir / filename
    file.save(file_path)

    pages = []
    if filename.lower().endswith('.txt'):
        pages = [{'page': 1, 'text': file_path.read_text(encoding='utf-8', errors='ignore')}]
    elif filename.lower().endswith('.pdf'):
        pages = load_pdf_pages(file_path)
    else:
        return jsonify({'error': 'Only PDF and TXT files are supported.'}), 400

    if not any(page.get('text', '').strip() for page in pages):
        return jsonify({'error': 'No readable text was found in this document.'}), 422

    document = save_document(filename, Path(filename).stem, pages, chunk_pages(pages))

    return jsonify({
        'message': 'File uploaded and indexed successfully.',
        'filename': filename,
        'document': {key: document[key] for key in ('id', 'title', 'filename', 'status', 'uploaded_at')},
        'page_count': len(pages),
        'chunk_count': len(chunk_pages(pages)),
    })
