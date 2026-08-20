import os

from dotenv import load_dotenv

load_dotenv()

try:
    from openai import OpenAI
except ImportError:  # pragma: no cover
    OpenAI = None


def generate_answer(query, docs):
    if not docs:
        return 'No relevant document context was available. Please upload a document with related content.'

    snippets = ' '.join(docs[:5])
    api_key = os.getenv('OPENAI_API_KEY')

    if api_key and OpenAI is not None:
        try:
            client = OpenAI(api_key=api_key)
            response = client.chat.completions.create(
                model='gpt-4o-mini',
                messages=[
                    {'role': 'system', 'content': 'You are a careful academic research assistant. Answer the user directly, synthesize the supplied evidence, distinguish findings from interpretation, and say when the evidence is insufficient. Use concise headings and bullets. Never invent citations.'},
                    {'role': 'user', 'content': f'Question: {query}\n\nEvidence from selected papers:\n{snippets[:6000]}'},
                ],
                temperature=0.2,
            )
            return response.choices[0].message.content.strip()
        except Exception:
            pass

    evidence = [snippet.strip() for snippet in docs[:5] if snippet.strip()]
    lead = evidence[0] if evidence else 'The selected papers did not contain a directly matching passage.'
    supporting = evidence[1:3]
    response = [f'Here is a grounded answer to: "{query}"', '', 'Main finding', lead]
    if supporting:
        response.extend(['', 'Supporting evidence', *[f'- {item}' for item in supporting]])
    response.extend(['', 'Confidence note', 'This answer is based only on the retrieved passages. Review the cited pages for the complete context.'])
    return '\n'.join(response)
