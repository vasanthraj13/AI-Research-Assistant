import logging
from pathlib import Path
from typing import Any, List, Optional

from fastapi import FastAPI, File, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

from services.academic_analysis import (
    build_knowledge_graph,
    compare_documents,
    detect_contradictions,
    detect_gaps,
    explain_equations,
    extract_methodology,
    generate_literature_review,
    generate_research_ideas,
    summarize_document,
    understand_visuals,
)
from services.auth_service import authenticate_user, create_user
from services.chunking import chunk_pages
from services.document_store import get_document, list_documents, save_document
from services.pdf_loader import load_pdf_pages
from services.rag_pipeline import clear_rag_cache, run_rag
from services.security import sanitize_filename, sanitize_name, validate_email, validate_password

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(name)s %(message)s')
logger = logging.getLogger('research-Assistant')

app = FastAPI(
    title='Research-Assistant AI Research Assistant API',
    description='Async FastAPI backend with Hybrid Search (Vector + BM25), Cross-Encoder Re-Ranking, Query Caching, and Grounded RAG.',
    version='2.0.0',
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'],
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)


def _selected_documents(document_ids: Optional[List[str]], maximum: int = 20):
    ids = list(dict.fromkeys(document_ids or []))[:maximum]
    documents = [get_document(document_id) for document_id in ids]
    return [document for document in documents if document]


@app.exception_handler(ValueError)
async def value_error_handler(request: Request, exc: ValueError):
    return JSONResponse(status_code=409, content={'error': str(exc)})


@app.exception_handler(Exception)
async def unexpected_error_handler(request: Request, exc: Exception):
    logger.exception('Unhandled request error: %s', exc)
    return JSONResponse(status_code=500, content={'error': 'The server could not complete that request.'})


class SignupPayload(BaseModel):
    name: str = ''
    email: str = ''
    password: str = ''


class LoginPayload(BaseModel):
    email: str = ''
    password: str = ''


class RagPayload(BaseModel):
    query: str = ''
    context: str = ''
    document_ids: List[str] = []
    user_email: Optional[str] = None
    history: List[dict[str, Any]] = []


class DocIdPayload(BaseModel):
    document_id: Optional[str] = None
    question: str = ''


class DocIdsPayload(BaseModel):
    document_ids: List[str] = []


@app.get('/')
async def health_check():
    return {
        'status': 'ok',
        'framework': 'FastAPI',
        'pipeline': 'Hybrid Search (Vector + BM25) -> Cross-Encoder Re-Rank -> Grounded LLM',
        'message': 'AI Research Assistant FastAPI backend is running.',
    }


@app.post('/api/auth/signup')
async def signup(payload: SignupPayload):
    name = (payload.name or '').strip()
    email = (payload.email or '').strip().lower()
    password = payload.password or ''

    if not name or not email or not password:
        return JSONResponse(status_code=400, content={'error': 'Name, email and password are required.'})
    if not validate_email(email):
        return JSONResponse(status_code=400, content={'error': 'Please provide a valid email address.'})
    if not validate_password(password):
        return JSONResponse(
            status_code=400,
            content={'error': 'Password must be at least 8 characters and contain uppercase, lowercase, and a number.'},
        )

    clean_name = sanitize_name(name)
    user = create_user({'name': clean_name, 'email': email, 'password': password})
    return {'message': 'User created', 'user': {'name': user['name'], 'email': user['email']}}


@app.post('/api/auth/login')
async def login(payload: LoginPayload):
    email = (payload.email or '').strip().lower()
    password = payload.password or ''

    user = authenticate_user(email, password)
    if not user:
        return JSONResponse(status_code=401, content={'error': 'Invalid credentials'})

    return {'message': 'Login successful', 'user': user}


@app.post('/api/upload/')
async def upload_file(file: UploadFile = File(...)):
    if not file:
        return JSONResponse(status_code=400, content={'error': 'No file uploaded'})

    filename = sanitize_filename(file.filename or 'uploaded.pdf')
    upload_dir = Path(__file__).resolve().parent / 'uploads'
    upload_dir.mkdir(parents=True, exist_ok=True)
    file_path = upload_dir / filename

    content = await file.read()
    file_path.write_bytes(content)

    pages: List[dict[str, Any]] = []
    if filename.lower().endswith('.txt'):
        pages = [{'page': 1, 'text': file_path.read_text(encoding='utf-8', errors='ignore'), 'section': 'General'}]
    elif filename.lower().endswith('.pdf'):
        pages = load_pdf_pages(file_path)
    else:
        return JSONResponse(status_code=400, content={'error': 'Only PDF and TXT files are supported.'})

    if not any(page.get('text', '').strip() for page in pages):
        return JSONResponse(status_code=422, content={'error': 'No readable text was found in this document.'})

    chunks = chunk_pages(pages, size=600, overlap=80, source_file=filename)
    document = save_document(filename, Path(filename).stem, pages, chunks)
    clear_rag_cache()

    return {
        'message': 'File uploaded and indexed successfully.',
        'filename': filename,
        'document': {key: document[key] for key in ('id', 'title', 'filename', 'status', 'uploaded_at')},
        'page_count': len(pages),
        'chunk_count': len(chunks),
    }


@app.post('/api/rag/')
async def rag_query(payload: RagPayload):
    query = (payload.query or '').strip()
    if not query:
        return JSONResponse(status_code=400, content={'error': 'A question is required.'})

    result = run_rag(
        query,
        (payload.context or '').strip(),
        payload.document_ids or [],
        payload.user_email,
        history=payload.history or [],
    )
    return {
        'answer': result['answer'],
        'chunk_count': result['chunk_count'],
        'retrieved_docs': result['retrieved_docs'],
        'citations': result['citations'],
        'pipeline': result['pipeline'],
        'status': 'rag_complete',
    }


@app.get('/api/documents/')
async def get_documents(search: str = ''):
    return {'documents': list_documents(search)}


@app.get('/api/documents/{document_id}')
async def get_single_document(document_id: str):
    result = get_document(document_id)
    if not result:
        return JSONResponse(status_code=404, content={'error': 'Document not found.'})
    return {'document': result}


@app.post('/api/academic/summary')
async def summary(payload: DocIdPayload):
    documents = _selected_documents([payload.document_id] if payload.document_id else [], 1)
    if not documents:
        return JSONResponse(status_code=400, content={'error': 'Select one paper to summarize.'})
    return {'summary': summarize_document(documents[0])}


@app.post('/api/academic/compare')
async def compare_papers(payload: DocIdsPayload):
    documents = _selected_documents(payload.document_ids, 5)
    if len(documents) < 2:
        return JSONResponse(status_code=400, content={'error': 'Select between 2 and 5 papers to compare.'})
    return {'comparison': compare_documents(documents)}


@app.post('/api/academic/gaps')
async def gaps(payload: DocIdsPayload):
    documents = _selected_documents(payload.document_ids, 20)
    if len(documents) < 2:
        return JSONResponse(status_code=400, content={'error': 'Select at least 2 papers for research-gap detection.'})
    return {'gaps': detect_gaps(documents)}


@app.post('/api/academic/literature-review')
async def literature_review(payload: DocIdsPayload):
    documents = _selected_documents(payload.document_ids, 20)
    if len(documents) < 2:
        return JSONResponse(status_code=400, content={'error': 'Select at least 2 papers to generate a literature review.'})
    return {'literature_review': generate_literature_review(documents)}


@app.post('/api/academic/literature-review/download')
async def download_literature_review(payload: DocIdsPayload):
    documents = _selected_documents(payload.document_ids, 20)
    if len(documents) < 2:
        return JSONResponse(status_code=400, content={'error': 'Select at least 2 papers to download a literature review.'})
    review = generate_literature_review(documents)
    return Response(
        content=review['download_markdown'],
        media_type='text/markdown',
        headers={'Content-Disposition': 'attachment; filename=literature-review.md'},
    )


@app.post('/api/academic/methodology')
async def methodology(payload: DocIdPayload):
    documents = _selected_documents([payload.document_id] if payload.document_id else [], 1)
    if not documents:
        return JSONResponse(status_code=400, content={'error': 'Select one paper to extract its methodology.'})
    return {'methodology': extract_methodology(documents[0])}


@app.post('/api/academic/contradictions')
async def contradictions(payload: DocIdsPayload):
    documents = _selected_documents(payload.document_ids, 20)
    if len(documents) < 2:
        return JSONResponse(status_code=400, content={'error': 'Select at least 2 papers to detect contradictions.'})
    return {'contradictions': detect_contradictions(documents)}


@app.post('/api/academic/visuals')
async def visuals(payload: DocIdPayload):
    documents = _selected_documents([payload.document_id] if payload.document_id else [], 1)
    if not documents:
        return JSONResponse(status_code=400, content={'error': 'Select one paper to analyze figures and tables.'})
    return {'visuals': understand_visuals(documents[0])}


@app.post('/api/academic/equations')
async def equations(payload: DocIdPayload):
    documents = _selected_documents([payload.document_id] if payload.document_id else [], 1)
    if not documents:
        return JSONResponse(status_code=400, content={'error': 'Select one paper to explain equations.'})
    return {'equations': explain_equations(documents[0], payload.question or '')}


@app.post('/api/academic/ideas')
async def ideas(payload: DocIdsPayload):
    documents = _selected_documents(payload.document_ids, 20)
    if len(documents) < 2:
        return JSONResponse(status_code=400, content={'error': 'Select at least 2 papers to generate research ideas.'})
    return {'ideas': generate_research_ideas(documents)}


@app.post('/api/academic/knowledge-graph')
async def knowledge_graph(payload: DocIdsPayload):
    documents = _selected_documents(payload.document_ids, 20)
    if not documents:
        return JSONResponse(status_code=400, content={'error': 'Select at least one paper to build a knowledge graph.'})
    return {'knowledge_graph': build_knowledge_graph(documents)}


if __name__ == '__main__':
    import uvicorn

    uvicorn.run('app:app', host='0.0.0.0', port=5000, reload=True)
