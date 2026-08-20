import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1]))

from services.rag_pipeline import run_rag
from services.llm import generate_answer


def test_rag_returns_grounded_answer_with_context():
    context = "Artificial intelligence is transforming healthcare by improving diagnostics and patient monitoring."
    result = run_rag("How is AI used in healthcare?", context)
    assert result['chunk_count'] >= 1
    assert result['answer']
    assert 'healthcare' in result['answer'].lower()


def test_generate_answer_handles_missing_docs():
    answer = generate_answer("What is this?", [])
    assert 'No relevant document context' in answer
