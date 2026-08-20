from services.chunking import chunk_text
from services.embedding import create_embedding
from services.llm import generate_answer
from services.retriever import retrieve
from services.retriever import retrieve_chunks
from services.document_store import get_document_chunks, list_documents, save_conversation


def run_rag(query, context='', document_ids=None, user_email=None):
    if document_ids or not context:
        chunks = get_document_chunks(document_ids)
        ranked_chunks = retrieve_chunks(chunks, query)
        docs = [chunk['text'] for chunk in ranked_chunks]
        citations = []
        names = {document['id']: document['title'] for document in list_documents()}
        for chunk in ranked_chunks:
            citations.append({'document_id': chunk['document_id'], 'title': names.get(chunk['document_id'], 'Research document'), 'page': chunk['page'], 'chunk': chunk['text'], 'score': chunk['score']})
    else:
        chunks = chunk_text(context or '', size=600)
        docs = retrieve('\n'.join(chunks), query)
        citations = []
    chunks = chunk_text(context or '', size=600)
    answer = generate_answer(query, docs)
    if citations:
        answer = answer + '\n\nSources:\n' + '\n'.join(f"[{citation['title']}, p. {citation['page']}] {citation['chunk'][:240]}" for citation in citations)
    if user_email is not None:
        save_conversation(query, answer, citations, user_email)
    return {
        'answer': answer,
        'chunk_count': len(chunks) if context else len(ranked_chunks),
        'retrieved_docs': docs,
        'citations': citations,
    }
