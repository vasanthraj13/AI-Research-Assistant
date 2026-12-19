import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from services.embedding import create_embedding


DB_PATH = Path(__file__).resolve().parents[1] / 'research.db'


def _connect():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_store():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with _connect() as connection:
        connection.executescript('''
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY, title TEXT NOT NULL, filename TEXT NOT NULL,
                text TEXT NOT NULL, pages_json TEXT NOT NULL, status TEXT NOT NULL,
                uploaded_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS chunks (
                id INTEGER PRIMARY KEY AUTOINCREMENT, document_id TEXT NOT NULL,
                text TEXT NOT NULL, page INTEGER NOT NULL, chunk_index INTEGER NOT NULL,
                embedding_json TEXT NOT NULL,
                source_file TEXT DEFAULT '',
                section TEXT DEFAULT 'General'
            );
            CREATE TABLE IF NOT EXISTS conversations (
                id INTEGER PRIMARY KEY AUTOINCREMENT, user_email TEXT, question TEXT NOT NULL,
                answer TEXT NOT NULL, citations_json TEXT NOT NULL, created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT, user_email TEXT, document_id TEXT,
                title TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
        ''')
        existing_cols = {row['name'] for row in connection.execute('PRAGMA table_info(chunks)').fetchall()}
        if 'source_file' not in existing_cols:
            connection.execute("ALTER TABLE chunks ADD COLUMN source_file TEXT DEFAULT ''")
        if 'section' not in existing_cols:
            connection.execute("ALTER TABLE chunks ADD COLUMN section TEXT DEFAULT 'General'")


def save_document(filename, title, pages, chunks):
    init_store()
    document_id = str(uuid4())
    now = datetime.now(timezone.utc).isoformat()
    text = '\n'.join(page.get('text', '') for page in pages).strip()
    with _connect() as connection:
        connection.execute(
            'INSERT INTO documents VALUES (?, ?, ?, ?, ?, ?, ?)',
            (document_id, title or filename, filename, text, json.dumps(pages), 'ready', now),
        )
        connection.executemany(
            'INSERT INTO chunks (document_id, text, page, chunk_index, embedding_json, source_file, section) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
                (
                    document_id,
                    chunk['text'],
                    chunk['page'],
                    chunk['chunk_index'],
                    json.dumps(create_embedding(chunk['text'])['vector']),
                    chunk.get('source_file') or filename,
                    chunk.get('section') or 'General',
                )
                for chunk in chunks
            ],
        )
    return get_document(document_id)


def get_document(document_id):
    init_store()
    with _connect() as connection:
        row = connection.execute('SELECT id, title, filename, text, pages_json, status, uploaded_at FROM documents WHERE id = ?', (document_id,)).fetchone()
    if not row:
        return None
    return _document_from_row(row)


def _document_from_row(row):
    return {
        'id': row['id'], 'title': row['title'], 'filename': row['filename'],
        'text': row['text'], 'pages': json.loads(row['pages_json']),
        'status': row['status'], 'uploaded_at': row['uploaded_at'],
    }


def list_documents(search=''):
    init_store()
    pattern = f"%{(search or '').strip()}%"
    with _connect() as connection:
        rows = connection.execute(
            'SELECT id, title, filename, text, pages_json, status, uploaded_at FROM documents WHERE title LIKE ? OR filename LIKE ? ORDER BY uploaded_at DESC',
            (pattern, pattern),
        ).fetchall()
    return [
        {key: document[key] for key in ('id', 'title', 'filename', 'status', 'uploaded_at')}
        | {'page_count': len(document['pages']), 'word_count': len(document['text'].split())}
        for document in map(_document_from_row, rows)
    ]


def get_document_chunks(document_ids=None):
    init_store()
    with _connect() as connection:
        if document_ids:
            placeholders = ','.join('?' for _ in document_ids)
            rows = connection.execute(f'SELECT * FROM chunks WHERE document_id IN ({placeholders})', tuple(document_ids)).fetchall()
        else:
            rows = connection.execute('SELECT * FROM chunks').fetchall()
    return [dict(row) | {'embedding': json.loads(row['embedding_json'])} for row in rows]


def save_document_text(filename, text):
    return save_document(
        filename,
        filename,
        [{'page': 1, 'text': text or '', 'section': 'General'}],
        [{'text': text or '', 'page': 1, 'chunk_index': 0, 'source_file': filename, 'section': 'General'}],
    )


def get_latest_document_text():
    documents = list_documents()
    return get_document(documents[0]['id'])['text'] if documents else ''


def get_latest_document_name():
    documents = list_documents()
    return documents[0]['filename'] if documents else ''


def save_conversation(question, answer, citations, user_email=None):
    init_store()
    with _connect() as connection:
        connection.execute(
            'INSERT INTO conversations (user_email, question, answer, citations_json, created_at) VALUES (?, ?, ?, ?, ?)',
            (user_email, question, answer, json.dumps(citations), datetime.now(timezone.utc).isoformat()),
        )


def list_conversations(user_email=None):
    init_store()
    with _connect() as connection:
        rows = connection.execute(
            'SELECT * FROM conversations WHERE user_email = ? OR (? IS NULL AND user_email IS NULL) ORDER BY created_at DESC LIMIT 50',
            (user_email, user_email),
        ).fetchall()
    return [dict(row) | {'citations': json.loads(row['citations_json'])} for row in rows]


def save_note(title, content, document_id=None, user_email=None):
    init_store()
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as connection:
        cursor = connection.execute(
            'INSERT INTO notes (user_email, document_id, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
            (user_email, document_id, title, content, now, now),
        )
    return {'id': cursor.lastrowid, 'title': title, 'content': content, 'document_id': document_id, 'updated_at': now}


def list_notes(user_email=None):
    init_store()
    with _connect() as connection:
        rows = connection.execute(
            'SELECT * FROM notes WHERE user_email = ? OR (? IS NULL AND user_email IS NULL) ORDER BY updated_at DESC',
            (user_email, user_email),
        ).fetchall()
    return [dict(row) for row in rows]
