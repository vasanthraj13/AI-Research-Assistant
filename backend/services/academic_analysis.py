import re
from collections import Counter
from urllib.parse import quote_plus


STOPWORDS = {
    'a', 'an', 'and', 'are', 'about', 'after', 'again', 'also', 'among', 'because', 'being', 'between',
    'could', 'from', 'have', 'into', 'more', 'most', 'other', 'over', 'such',
    'than', 'their', 'there', 'these', 'they', 'this', 'through', 'using',
    'be', 'by', 'for', 'from', 'has', 'is', 'it', 'of', 'on', 'or', 'that', 'the', 'to', 'was', 'were', 'which', 'with', 'would', 'paper', 'study', 'research', 'results',
}


def sentences(text):
    return [part.strip() for part in re.split(r'(?<=[.!?])\s+', text or '') if part.strip()]


def keywords(text, limit=12):
    terms = re.findall(r'[a-zA-Z][a-zA-Z0-9-]{2,}', (text or '').lower())
    counts = Counter(term for term in terms if term not in STOPWORDS)
    return [term for term, _ in counts.most_common(limit)]


def section_sentences(text, patterns, limit=3):
    matches = [sentence for sentence in sentences(text) if any(re.search(pattern, sentence, re.I) for pattern in patterns)]
    return matches[:limit] or sentences(text)[:limit]


def evidence_sentences(text, patterns, limit=5):
    matches = [sentence for sentence in sentences(text) if any(re.search(pattern, sentence, re.I) for pattern in patterns)]
    return matches[:limit]


def summarize_document(document):
    text = document.get('text', '')
    parts = sentences(text)
    short = ' '.join(parts[:3])[:700]
    return {
        'document_id': document['id'],
        'title': document['title'],
        'short_summary': short or 'No readable text was extracted from this paper.',
        'detailed_summary': {
            'abstract_summary': ' '.join(parts[:2])[:900],
            'key_contributions': section_sentences(text, [r'contribut', r'propose', r'introduce', r'present'], 4),
            'methodology': section_sentences(text, [r'method', r'approach', r'architecture', r'algorithm', r'dataset'], 4),
            'results': section_sentences(text, [r'result', r'achiev', r'accuracy', r'performance', r'evaluat'], 4),
            'limitations': section_sentences(text, [r'limitation', r'however', r'future work', r'limitation'], 3),
            'future_work': section_sentences(text, [r'future', r'remain', r'next work', r'open question'], 3),
        },
        'keywords': keywords(text),
        'status': 'summarized',
    }


def compare_documents(documents):
    rows = []
    for document in documents:
        summary = summarize_document(document)
        rows.append({
            'document_id': document['id'],
            'title': document['title'],
            'methodology': summary['detailed_summary']['methodology'],
            'datasets_and_results': summary['detailed_summary']['results'],
            'limitations': summary['detailed_summary']['limitations'],
            'conclusion_signals': summary['detailed_summary']['future_work'],
            'keywords': summary['keywords'],
            'short_summary': summary['short_summary'],
        })
    shared = sorted(set.intersection(*(set(row['keywords']) for row in rows))) if rows else []
    unique = {row['title']: sorted(set(row['keywords']) - set(shared)) for row in rows}
    return {
        'papers': rows,
        'shared_themes': shared,
        'distinctive_themes': unique,
        'methodology_comparison': ' '.join(f"{row['title']}: {' '.join(row['methodology'][:2])}" for row in rows),
        'results_comparison': ' '.join(f"{row['title']}: {' '.join(row['datasets_and_results'][:2])}" for row in rows),
        'limitations_comparison': ' '.join(f"{row['title']}: {' '.join(row['limitations'][:2])}" for row in rows),
        'status': 'compared',
    }


def detect_gaps(documents):
    summaries = [summarize_document(document) for document in documents]
    all_keywords = Counter(keyword for summary in summaries for keyword in summary['keywords'])
    shared = [keyword for keyword, count in all_keywords.items() if count >= max(2, len(documents) // 2)]
    uncommon = [keyword for keyword, count in all_keywords.items() if count == 1]
    limitations = [sentence for summary in summaries for sentence in summary['detailed_summary']['limitations']]
    future_work = [sentence for summary in summaries for sentence in summary['detailed_summary']['future_work']]
    paper_reports = [{
        'title': summary['title'],
        'repeated_topics': [keyword for keyword in summary['keywords'] if keyword in shared],
        'possible_gaps': summary['detailed_summary']['limitations'] + summary['detailed_summary']['future_work'],
        'evidence': summary['detailed_summary']['results'],
    } for summary in summaries]
    return {
        'solved_or_repeated_themes': shared[:15],
        'underexplored_topics': uncommon[:15],
        'conflicting_or_divergent_evidence': [row for summary in summaries for row in summary['detailed_summary']['results'] if any(word in row.lower() for word in ('however', 'contradict', 'lower', 'fail'))][:8],
        'missing_experiments': limitations[:10],
        'research_opportunities': future_work[:10] or [f'Validate {topic} across additional datasets and settings.' for topic in uncommon[:5]],
        'paper_reports': paper_reports,
        'status': 'gaps_detected',
    }


def generate_literature_review(documents):
    summaries = [summarize_document(document) for document in documents]
    topic_counts = Counter(keyword for summary in summaries for keyword in summary['keywords'])
    topic = ', '.join(keyword for keyword, _ in topic_counts.most_common(8))
    entries = [{
        'title': summary['title'],
        'year': next((match.group(0) for match in re.finditer(r'\b(?:19|20)\d{2}\b', summary['short_summary'])), 'Unknown'),
        'topics': summary['keywords'][:6],
        'method': summary['detailed_summary']['methodology'][:2],
        'results': summary['detailed_summary']['results'][:2],
        'abstract_summary': summary['short_summary'],
        'reference_links': {
            'title_search': f"https://scholar.google.com/scholar?q={quote_plus(summary['title'])}",
            'semantic_scholar': f"https://www.semanticscholar.org/search?q={quote_plus(summary['title'])}",
        },
    } for summary in summaries]
    body = ' '.join(f"{entry['title']} addresses {', '.join(entry['topics'][:3])}. {' '.join(entry['results'])}" for entry in entries)
    return {
        'title': 'Structured Literature Review',
        'paper_count': len(documents),
        'organizing_topics': topic,
        'papers': entries,
        'review': body[:5000],
        'download_markdown': '# Structured Literature Review\n\n' + '\n\n'.join(f"## {entry['title']}\n\n{entry['abstract_summary']}\n\nMethod: {' '.join(entry['method'])}\n\nResults: {' '.join(entry['results'])}" for entry in entries),
        'status': 'review_generated',
    }


def extract_methodology(document):
    text = document.get('text', '')
    method = evidence_sentences(text, [r'method', r'approach', r'architecture', r'algorithm', r'workflow', r'procedure', r'model', r'train'], 8)
    datasets = evidence_sentences(text, [r'dataset', r'corpus', r'benchmark', r'sample', r'participants', r'data'], 6)
    metrics = evidence_sentences(text, [r'accuracy', r'precision', r'recall', r'f1', r'auc', r'metric', r'evaluation', r'performance'], 6)
    return {
        'title': document['title'],
        'method_steps': method,
        'datasets': datasets,
        'evaluation_metrics': metrics,
        'experimental_signals': keywords(' '.join(method + datasets + metrics), 15),
        'workflow': ['Input/data preparation', 'Model or method execution', 'Evaluation against reported metrics'],
        'paper_evidence': [{'section': 'Method', 'text': item} for item in method] + [{'section': 'Dataset', 'text': item} for item in datasets] + [{'section': 'Metric', 'text': item} for item in metrics],
        'status': 'methodology_extracted',
    }


def detect_contradictions(documents):
    claims = []
    for document in documents:
        for sentence in sentences(document.get('text', '')):
            if any(re.search(pattern, sentence, re.I) for pattern in (r'result', r'find', r'achiev', r'outperform', r'improv', r'no significant', r'fail')):
                claims.append({'title': document['title'], 'claim': sentence})
    pairs = []
    for index, left in enumerate(claims):
        left_terms = set(keywords(left['claim'], 20))
        for right in claims[index + 1:]:
            right_terms = set(keywords(right['claim'], 20))
            overlap = left_terms & right_terms
            opposing = any(word in left['claim'].lower() for word in ('no ', 'fail', 'lower', 'worse')) != any(word in right['claim'].lower() for word in ('no ', 'fail', 'lower', 'worse'))
            if len(overlap) >= 2 and opposing:
                pairs.append({'paper_a': left['title'], 'claim_a': left['claim'], 'paper_b': right['title'], 'claim_b': right['claim'], 'shared_topics': sorted(overlap)})
    return {'possible_contradictions': pairs[:12], 'status': 'contradictions_detected'}


def understand_visuals(document):
    text = document.get('text', '')
    figures = [sentence for sentence in sentences(text) if re.search(r'\b(fig(?:ure)?\.?|plot|chart|graph)\s*\d*', sentence, re.I)]
    tables = [sentence for sentence in sentences(text) if re.search(r'\btable\s*\d*|\|.*\|', sentence, re.I)]
    equations = [sentence for sentence in sentences(text) if re.search(r'=|\b(eq(?:uation)?\.?)\s*\d+', sentence, re.I)]
    visual_summary = []
    for item in figures[:12]:
        visual_summary.append({'type': 'figure', 'caption': item, 'what_to_check': 'Inspect axes, legend, baseline, trend, and outliers in the original PDF.'})
    for item in tables[:12]:
        visual_summary.append({'type': 'table', 'caption': item, 'what_to_check': 'Compare rows, columns, metric definitions, best values, and variance.'})
    return {
        'figures': [{'description': item, 'interpretation': 'Inspect axes, legend, baseline, trend, and outliers in the original PDF.'} for item in figures[:12]],
        'tables': [{'description': item, 'interpretation': 'Compare rows, columns, metric definitions, best values, and variance.'} for item in tables[:12]],
        'visual_summary': visual_summary,
        'equation_candidates': equations[:12],
        'status': 'visuals_analyzed',
    }


def explain_equations(document, question=''):
    equations = [sentence for sentence in sentences(document.get('text', '')) if re.search(r'=|\b(eq(?:uation)?\.?)\s*\d+', sentence, re.I)]
    explanations = []
    for equation in equations[:10]:
        variables = sorted(set(re.findall(r'\b[A-Za-z][A-Za-z0-9_]*\b', equation)))
        explanations.append({'equation_or_context': equation, 'variables': variables, 'explanation': f'This expression relates {", ".join(variables[:6]) or "the variables shown"}. Read it with the surrounding paragraph to confirm each symbol, units, and assumptions.', 'how_to_use': 'Identify the inputs, apply the operation in order, and compare the output with the paper’s reported metric.'})
    if not explanations:
        explanations.append({'equation_or_context': 'No explicit equation was extracted from the PDF text.', 'variables': [], 'explanation': 'The PDF may contain equations as images or scanned content. Use the original page image or provide the equation text for interpretation.', 'how_to_use': 'Upload a text-readable PDF or paste the equation into the question.'})
    return {
        'question': question,
        'equations': explanations,
        'status': 'equations_explained',
    }


def generate_research_ideas(documents):
    gaps = detect_gaps(documents)
    topics = gaps['underexplored_topics'] or gaps['solved_or_repeated_themes'][:5] or ['robustness', 'cross-dataset evaluation', 'reproducibility']
    return {
        'ideas': [{'title': f'Robust evaluation of {topic}', 'research_question': f'How does {topic} perform across unseen datasets, domains, and baselines?', 'suggested_experiment': f'Build a cross-dataset benchmark for {topic} and report accuracy, robustness, and failure cases.', 'motivation': 'This idea is grounded in topics and limitations extracted from the selected papers.'} for topic in topics[:8]],
        'status': 'ideas_generated',
    }


def build_knowledge_graph(documents):
    nodes = []
    edges = []
    for document in documents:
        nodes.append({'id': document['id'], 'label': document['title'], 'type': 'paper'})
        paper_keywords = keywords(document.get('text', ''), 8)
        for keyword in paper_keywords:
            keyword_id = f'concept:{keyword}'
            if not any(node['id'] == keyword_id for node in nodes):
                nodes.append({'id': keyword_id, 'label': keyword, 'type': 'concept'})
            edges.append({'source': document['id'], 'target': keyword_id, 'relation': 'discusses'})
    concepts = [node for node in nodes if node['type'] == 'concept']
    return {'nodes': nodes, 'edges': edges, 'concept_count': len(concepts), 'paper_count': len(documents), 'instructions': 'Paper nodes connect to concepts extracted from their text. Shared concepts reveal relationships across the selected literature.', 'status': 'knowledge_graph_built'}