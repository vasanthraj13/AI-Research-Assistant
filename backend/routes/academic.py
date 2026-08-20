from flask import Blueprint, Response, jsonify, request

from services.academic_analysis import (build_knowledge_graph, compare_documents, detect_contradictions, detect_gaps, explain_equations, extract_methodology, generate_literature_review, generate_research_ideas, summarize_document, understand_visuals)
from services.document_store import get_document


academic_bp = Blueprint('academic', __name__)


def selected_documents(document_ids, maximum=20):
    ids = list(dict.fromkeys(document_ids or []))[:maximum]
    documents = [get_document(document_id) for document_id in ids]
    return [document for document in documents if document]


@academic_bp.post('/summary')
def summary():
    payload = request.get_json(silent=True) or {}
    documents = selected_documents([payload.get('document_id')], 1)
    if not documents:
        return jsonify({'error': 'Select one paper to summarize.'}), 400
    return jsonify({'summary': summarize_document(documents[0])})


@academic_bp.post('/compare')
def compare_papers():
    payload = request.get_json(silent=True) or {}
    documents = selected_documents(payload.get('document_ids'), 5)
    if len(documents) < 2:
        return jsonify({'error': 'Select between 2 and 5 papers to compare.'}), 400
    return jsonify({'comparison': compare_documents(documents)})


@academic_bp.post('/gaps')
def gaps():
    payload = request.get_json(silent=True) or {}
    documents = selected_documents(payload.get('document_ids'), 20)
    if len(documents) < 2:
        return jsonify({'error': 'Select at least 2 papers for research-gap detection.'}), 400
    return jsonify({'gaps': detect_gaps(documents)})


@academic_bp.post('/literature-review')
def literature_review():
    payload = request.get_json(silent=True) or {}
    documents = selected_documents(payload.get('document_ids'), 20)
    if len(documents) < 2:
        return jsonify({'error': 'Select at least 2 papers to generate a literature review.'}), 400
    return jsonify({'literature_review': generate_literature_review(documents)})


@academic_bp.post('/literature-review/download')
def download_literature_review():
    payload = request.get_json(silent=True) or {}
    documents = selected_documents(payload.get('document_ids'), 20)
    if len(documents) < 2:
        return jsonify({'error': 'Select at least 2 papers to download a literature review.'}), 400
    review = generate_literature_review(documents)
    return Response(review['download_markdown'], mimetype='text/markdown', headers={'Content-Disposition': 'attachment; filename=literature-review.md'})


@academic_bp.post('/methodology')
def methodology():
    documents = selected_documents([(request.get_json(silent=True) or {}).get('document_id')], 1)
    if not documents:
        return jsonify({'error': 'Select one paper to extract its methodology.'}), 400
    return jsonify({'methodology': extract_methodology(documents[0])})


@academic_bp.post('/contradictions')
def contradictions():
    payload = request.get_json(silent=True) or {}
    documents = selected_documents(payload.get('document_ids'), 20)
    if len(documents) < 2:
        return jsonify({'error': 'Select at least 2 papers to detect contradictions.'}), 400
    return jsonify({'contradictions': detect_contradictions(documents)})


@academic_bp.post('/visuals')
def visuals():
    documents = selected_documents([(request.get_json(silent=True) or {}).get('document_id')], 1)
    if not documents:
        return jsonify({'error': 'Select one paper to analyze figures and tables.'}), 400
    return jsonify({'visuals': understand_visuals(documents[0])})


@academic_bp.post('/equations')
def equations():
    payload = request.get_json(silent=True) or {}
    documents = selected_documents([payload.get('document_id')], 1)
    if not documents:
        return jsonify({'error': 'Select one paper to explain equations.'}), 400
    return jsonify({'equations': explain_equations(documents[0], payload.get('question', ''))})


@academic_bp.post('/ideas')
def ideas():
    documents = selected_documents((request.get_json(silent=True) or {}).get('document_ids'), 20)
    if len(documents) < 2:
        return jsonify({'error': 'Select at least 2 papers to generate research ideas.'}), 400
    return jsonify({'ideas': generate_research_ideas(documents)})


@academic_bp.post('/knowledge-graph')
def knowledge_graph():
    documents = selected_documents((request.get_json(silent=True) or {}).get('document_ids'), 20)
    if not documents:
        return jsonify({'error': 'Select at least one paper to build a knowledge graph.'}), 400
    return jsonify({'knowledge_graph': build_knowledge_graph(documents)})