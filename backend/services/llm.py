import os
import re

from dotenv import load_dotenv

load_dotenv()

try:
    from openai import OpenAI
except ImportError:  # pragma: no cover
    OpenAI = None


STRICT_SYSTEM_PROMPT = (
    "You are a helpful, clear, and accurate AI Research Assistant. "
    "Answer the user's question directly like a knowledgeable chatbot, using ONLY the facts provided in the retrieved document context below. "
    "If the answer is not supported by the provided context, say: "
    "\"I don't know based on the provided documents.\" and suggest what the user could upload or ask instead. "
    "Use clear formatting: short paragraphs, bullet points for key facts, and plain language. Never invent citations."
)

STOP_WORDS = {
    'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for', 'on', 'with', 'is', 'are',
    'was', 'were', 'be', 'been', 'being', 'by', 'as', 'at', 'from', 'this', 'that',
    'these', 'those', 'it', 'its', 'what', 'which', 'how', 'why', 'when', 'where',
    'who', 'can', 'could', 'would', 'should', 'does', 'do', 'did', 'me', 'my',
    'about', 'tell', 'explain', 'give', 'please', 'more', 'paper', 'papers', 'document',
}


def _query_keywords(text):
    return [t for t in re.findall(r'[a-zA-Z0-9]+', (text or '').lower()) if t not in STOP_WORDS and len(t) > 1]


def _split_sentences(text):
    cleaned = re.sub(r'\s+', ' ', (text or '')).strip()
    if not cleaned:
        return []
    parts = re.split(r'(?<=[.!?])\s+', cleaned)
    return [p.strip() for p in parts if len(p.strip()) >= 25]


def _is_greeting(query):
    q = (query or '').strip().lower().rstrip('!.?')
    return q in {'hi', 'hello', 'hey', 'hii', 'good morning', 'good afternoon', 'good evening', 'help', 'what can you do'}


def _rank_sentences(query, docs, max_sentences=5):
    keywords = set(_query_keywords(query))
    query_lower = (query or '').strip().lower()
    seen = set()
    scored = []

    for doc in docs:
        for sentence in _split_sentences(doc):
            key = sentence.lower()[:120]
            if key in seen:
                continue
            seen.add(key)
            tokens = set(re.findall(r'[a-zA-Z0-9]+', sentence.lower()))
            overlap = len(keywords & tokens)
            ratio = overlap / max(len(keywords), 1)
            phrase_bonus = 0.4 if (len(query_lower) > 5 and query_lower in sentence.lower()) else 0.0
            # Favor crisp, informative sentences over very short fragments or huge run-ons
            length_bonus = 0.15 if 50 <= len(sentence) <= 320 else 0.0
            score = ratio + (0.1 * overlap) + phrase_bonus + length_bonus
            scored.append((score, sentence))

    scored.sort(key=lambda item: item[0], reverse=True)
    return [s for _, s in scored[:max_sentences]]


def generate_answer(query, docs, history=None):
    if _is_greeting(query):
        return (
            "Hello! I'm your AI Research Assistant.\n\n"
            "You can ask me anything about your uploaded papers, for example:\n"
            "- What are the main findings or conclusions?\n"
            "- Explain the methodology in simple terms.\n"
            "- What limitations or open problems are mentioned?\n"
            "- Compare approaches, datasets, or metrics.\n\n"
            "Type a question below and I'll answer strictly from your documents with page citations."
        )

    if not docs:
        return "No relevant document context was available. Please upload a document or select papers from your library so I can answer your question."

    snippets = '\n\n---\n\n'.join(docs[:5])
    api_key = os.getenv('OPENAI_API_KEY')

    if api_key and OpenAI is not None:
        try:
            client = OpenAI(api_key=api_key)
            messages = [{'role': 'system', 'content': STRICT_SYSTEM_PROMPT}]
            if history:
                for turn in history[-6:]:
                    role = turn.get('role')
                    content = (turn.get('content') or '').strip()
                    if role in ('user', 'assistant') and content:
                        messages.append({'role': role, 'content': content[:1500]})
            messages.append({
                'role': 'user',
                'content': f'Question: {query}\n\nRetrieved Evidence:\n{snippets[:6000]}',
            })
            response = client.chat.completions.create(
                model='gpt-4o-mini',
                messages=messages,
                temperature=0.2,
            )
            return response.choices[0].message.content.strip()
        except Exception:
            pass

    # Smart extractive conversational fallback (works without any API key)
    best_sentences = _rank_sentences(query, docs[:5], max_sentences=4)
    if not best_sentences:
        fallback = (docs[0] or '').strip()[:450]
        return f"Here is the most relevant passage I found:\n\n{fallback}"

    q_lower = (query or '').lower()
    want_bullets = any(word in q_lower for word in ['list', 'bullet', 'points', 'steps', 'key', 'summarize', 'summary', 'main'])
    want_simple = any(word in q_lower for word in ['simple', 'eli5', 'beginner', 'easy', 'brief', 'short'])

    if want_bullets:
        bullets = '\n'.join(f'- {s}' for s in best_sentences)
        return f"Here are the key points from your documents:\n\n{bullets}"

    if want_simple:
        lead = best_sentences[0]
        extra = best_sentences[1:2]
        lines = [f"In short: {lead}"]
        if extra:
            lines.extend(['', f"Also: {extra[0]}"])
        return '\n'.join(lines)

    lead = best_sentences[0]
    supporting = best_sentences[1:4]
    parts = [lead]
    if supporting:
        parts.extend(['', 'Supporting details from your papers:', *[f'- {s}' for s in supporting]])
    return '\n'.join(parts)
