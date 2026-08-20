import { useEffect, useMemo, useState } from 'react';

const API = 'http://localhost:5000/api';

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

const actionButton = 'rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-500/20 disabled:opacity-40';
const panel = 'rounded-3xl border border-white/10 bg-slate-900/70 p-5 shadow-2xl shadow-black/20 backdrop-blur';
const compactTitle = (title) => title && title.length > 58 ? `${title.slice(0, 55)}...` : title;

function HomePage({ user, onStatus }) {
  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState([]);
  const [question, setQuestion] = useState('');
  const answer = null;
  const summary = null;
  const comparison = null;
  const gaps = null;
  const review = null;
  const methodology = null;
  const contradictions = null;
  const visuals = null;
  const equations = null;
  const ideas = null;
  const knowledgeGraph = null;
  const [busy, setBusy] = useState(false);
  const [featureError, setFeatureError] = useState('');
  const [activePanel, setActivePanel] = useState('ask');

  const loadWorkspace = async () => {
    const [documentData] = await Promise.all([
      request(`/documents/?search=${encodeURIComponent(search)}`),
    ]);
    setDocuments(documentData.documents);
  };

  useEffect(() => {
    loadWorkspace().catch((error) => onStatus(error.message));
    const refresh = () => loadWorkspace().catch((error) => onStatus(error.message));
    window.addEventListener('documents-changed', refresh);
    return () => window.removeEventListener('documents-changed', refresh);
  }, [search, user.email]);

  const selectedDocuments = useMemo(() => documents.filter((document) => selected.includes(document.id)), [documents, selected]);
  const toggleDocument = (id) => setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const run = async (action, message, feature) => {
    const resultTab = feature ? window.open('/results/pending', '_blank') : null;
    if (feature && !resultTab) {
      const message = 'The browser blocked the result tab. Allow pop-ups for this site and try again.';
      setFeatureError(message);
      onStatus(message);
      return;
    }
    setBusy(true);
    setFeatureError('');
    try {
      const result = await action();
      if (feature && result) {
        const resultId = `research-result-${Date.now()}`;
        localStorage.setItem(resultId, JSON.stringify({ feature, result, createdAt: new Date().toISOString() }));
        if (resultTab && !resultTab.closed) resultTab.location.href = `/results/${feature}?id=${encodeURIComponent(resultId)}`;
      }
      if (message) onStatus(message);
    } catch (error) {
      if (resultTab && !resultTab.closed) resultTab.close();
      setFeatureError(error.message); onStatus(error.message);
    } finally { setBusy(false); }
  };

  const ask = () => run(async () => {
    if (!question.trim() || !selected.length) throw new Error('Select papers and enter a question.');
    const data = await request('/rag/', { method: 'POST', body: JSON.stringify({ query: question, document_ids: selected, user_email: user.email }) });
    return data;
  }, 'Cross-paper answer ready with citations.', 'ask');

  const summarize = () => run(async () => {
    const summaryDocumentId = selected.length === 1 ? selected[0] : documents.length === 1 ? documents[0].id : null;
    if (!summaryDocumentId) throw new Error('Select exactly one paper for a summary.');
    const data = await request('/academic/summary', { method: 'POST', body: JSON.stringify({ document_id: summaryDocumentId }) });
    if (!data.summary?.short_summary && !data.summary?.detailed_summary) throw new Error('The paper did not contain enough readable text to generate a summary.');
    return data.summary;
  }, 'Short and detailed paper summary generated.', 'summary');

  const compare = () => run(async () => {
    if (selected.length < 2 || selected.length > 5) throw new Error('Select between 2 and 5 papers to compare.');
    const data = (await request('/academic/compare', { method: 'POST', body: JSON.stringify({ document_ids: selected }) })).comparison;
    return data;
  }, 'Paper comparison generated.', 'compare');

  const findGaps = () => run(async () => {
    if (selected.length < 2) throw new Error('Select at least 2 papers for gap detection.');
    const data = (await request('/academic/gaps', { method: 'POST', body: JSON.stringify({ document_ids: selected }) })).gaps;
    return data;
  }, 'Research gaps and opportunities identified.', 'gaps');

  const generateReview = () => run(async () => {
    if (selected.length < 2) throw new Error('Select at least 2 papers for a literature review.');
    const data = (await request('/academic/literature-review', { method: 'POST', body: JSON.stringify({ document_ids: selected }) })).literature_review;
    return data;
  }, 'Structured literature review generated.', 'review');

  const downloadReview = async () => {
    if (selected.length < 2) {
      setFeatureError('Select at least two papers before downloading the literature review.');
      return;
    }
    try {
      const response = await fetch(`${API}/academic/literature-review/download`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ document_ids: selected }) });
      if (!response.ok) throw new Error('Could not download the literature review.');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'literature-review.md';
      link.click();
      URL.revokeObjectURL(url);
      onStatus('Literature review downloaded.');
    } catch (error) {
      setFeatureError(error.message);
      onStatus(error.message);
    }
  };

  const extractMethodology = () => run(async () => {
    if (selected.length !== 1) throw new Error('Select exactly one paper for methodology extraction.');
    const data = (await request('/academic/methodology', { method: 'POST', body: JSON.stringify({ document_id: selected[0] }) })).methodology;
    return data;
  }, 'Methodology extracted.', 'methodology');

  const detectContradictions = () => run(async () => {
    if (selected.length < 2) throw new Error('Select at least 2 papers for contradiction detection.');
    const data = (await request('/academic/contradictions', { method: 'POST', body: JSON.stringify({ document_ids: selected }) })).contradictions;
    return data;
  }, 'Possible contradictions identified.', 'contradictions');

  const analyzeVisuals = () => run(async () => {
    if (selected.length !== 1) throw new Error('Select exactly one paper for figure and table analysis.');
    const data = (await request('/academic/visuals', { method: 'POST', body: JSON.stringify({ document_id: selected[0] }) })).visuals;
    return data;
  }, 'Figure and table signals extracted.', 'visuals');

  const explainPaperEquations = () => run(async () => {
    if (selected.length !== 1) throw new Error('Select exactly one paper for equation explanation.');
    const data = (await request('/academic/equations', { method: 'POST', body: JSON.stringify({ document_id: selected[0] }) })).equations;
    return data;
  }, 'Equation context extracted.', 'equations');

  const generateIdeas = () => run(async () => {
    if (selected.length < 2) throw new Error('Select at least 2 papers for research idea generation.');
    const data = (await request('/academic/ideas', { method: 'POST', body: JSON.stringify({ document_ids: selected }) })).ideas;
    return data;
  }, 'Research ideas generated.', 'ideas');

  const buildGraph = () => run(async () => {
    if (!selected.length) throw new Error('Select at least one paper for the knowledge graph.');
    const data = (await request('/academic/knowledge-graph', { method: 'POST', body: JSON.stringify({ document_ids: selected }) })).knowledge_graph;
    return data;
  }, 'Knowledge graph built.', 'knowledge-graph');

  const renderList = (items = []) => <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">{items.length ? items.map((item, index) => <li key={`${item}-${index}`}>{item}</li>) : <li>No evidence extracted for this section.</li>}</ul>;

  return (
    <div className="grid gap-3">
      {featureError && <div role="alert" className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{featureError}</div>}
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <span>Selected papers: {selected.length}</span>
        <button onClick={downloadReview} disabled={busy || selected.length < 2} className={actionButton}>Download literature review</button>
      </div>
      {comparison?.papers?.length > 0 && <section className={panel}><h3 className="text-lg font-semibold text-white">Separate paper comparison</h3><div className="mt-4 grid gap-4 md:grid-cols-2">{comparison.papers.map((paper, index) => <article key={paper.document_id} className="min-w-0 rounded-2xl border border-white/10 bg-slate-800/60 p-4"><p className="text-xs uppercase text-cyan-300">Paper {index + 1}</p><h4 className="mt-1 break-words font-semibold text-white" title={paper.title}>{compactTitle(paper.title)}</h4><p className="mt-3 text-sm text-slate-300">{paper.short_summary}</p><p className="mt-3 text-sm text-cyan-200">Methodology</p>{renderList(paper.methodology)}<p className="mt-3 text-sm text-cyan-200">Results and limitations</p>{renderList([...(paper.datasets_and_results || []), ...(paper.limitations || [])])}</article>)}</div></section>}
      {review?.papers?.length > 0 && <section className={panel}><h3 className="text-lg font-semibold text-white">Literature references</h3><p className="mt-1 text-sm text-slate-400">Open the exact indexed paper title in scholarly search services, or download the generated review above.</p><div className="mt-4 grid gap-3 md:grid-cols-2">{review.papers.map((paper) => <div key={paper.title} className="min-w-0 rounded-2xl border border-white/10 bg-slate-800/60 p-4"><p className="break-words font-semibold text-white" title={paper.title}>{compactTitle(paper.title)}</p><div className="mt-3 flex gap-3 text-xs"><a href={paper.reference_links?.title_search} target="_blank" rel="noreferrer" className="text-cyan-300 underline">Google Scholar</a><a href={paper.reference_links?.semantic_scholar} target="_blank" rel="noreferrer" className="text-cyan-300 underline">Semantic Scholar</a></div></div>)}</div></section>}
      <p className="text-xs text-slate-500">Selected papers: {selected.length}. Summary and methodology require exactly one. Compare, gaps, review, contradictions, and research ideas require at least two.</p>
      <section className="rounded-3xl border border-cyan-500/20 bg-gradient-to-br from-cyan-600/20 via-slate-900 to-blue-900/40 p-6 shadow-2xl shadow-cyan-950/40">
        <p className="text-sm font-semibold uppercase text-cyan-300">Academic research platform</p>
        <h2 className="mt-2 text-3xl font-semibold text-white">Your literature desk, grounded in papers.</h2>
        <p className="mt-2 max-w-3xl text-sm text-slate-300">Select a paper set, ask across the literature, compare methods and results, find research gaps, or generate a structured review.</p>
        <div className="mt-5 flex flex-wrap gap-2 text-xs text-cyan-100"><span className="rounded-full bg-white/10 px-3 py-1">{documents.length} papers indexed</span><span className="rounded-full bg-white/10 px-3 py-1">{selected.length} selected</span><span className="rounded-full bg-white/10 px-3 py-1">Page-level citations</span></div>
      </section>

      <section className={panel}>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"><div><h3 className="text-lg font-semibold text-white">Paper library</h3><p className="text-sm text-slate-400">Choose up to 20 papers. Upload more using the panel above.</p></div><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search paper title" className="rounded-xl border border-white/10 bg-slate-800 px-3 py-2 text-sm text-white outline-none" /></div>
        <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">{documents.map((document) => <label key={document.id} className={`min-w-0 cursor-pointer rounded-2xl border p-4 ${selected.includes(document.id) ? 'border-cyan-400 bg-cyan-500/10' : 'border-white/10 bg-slate-800/60'}`}><input type="checkbox" checked={selected.includes(document.id)} onChange={() => toggleDocument(document.id)} className="mr-3 accent-cyan-400" /><span className="block break-words font-medium text-white" title={document.title}>{compactTitle(document.title)}</span><span className="mt-1 block text-xs text-slate-400">{document.page_count} pages | {document.word_count} words</span></label>)}{!documents.length && <p className="text-sm text-slate-400">No papers indexed yet. Upload a PDF to begin.</p>}</div>
      </section>

      <nav className="flex flex-wrap gap-2"><button className={activePanel === 'ask' ? `${actionButton} border-cyan-300 bg-cyan-500/30` : actionButton} onClick={() => setActivePanel('ask')}>Ask across papers</button><button className={activePanel === 'summary' ? `${actionButton} border-cyan-300 bg-cyan-500/30` : actionButton} onClick={() => setActivePanel('summary')}>Paper summary</button><button className={activePanel === 'compare' ? `${actionButton} border-cyan-300 bg-cyan-500/30` : actionButton} onClick={() => setActivePanel('compare')}>Compare papers</button><button className={activePanel === 'gaps' ? `${actionButton} border-cyan-300 bg-cyan-500/30` : actionButton} onClick={() => setActivePanel('gaps')}>Research gaps</button><button className={activePanel === 'review' ? `${actionButton} border-cyan-300 bg-cyan-500/30` : actionButton} onClick={() => setActivePanel('review')}>Literature review</button><button className={activePanel === 'methodology' ? `${actionButton} border-cyan-300 bg-cyan-500/30` : actionButton} onClick={() => setActivePanel('methodology')}>Methodology</button><button className={activePanel === 'contradictions' ? `${actionButton} border-cyan-300 bg-cyan-500/30` : actionButton} onClick={() => setActivePanel('contradictions')}>Contradictions</button><button className={activePanel === 'advanced' ? `${actionButton} border-cyan-300 bg-cyan-500/30` : actionButton} onClick={() => setActivePanel('advanced')}>Advanced intelligence</button></nav>

      {activePanel === 'ask' && <section className={panel}><h3 className="text-lg font-semibold text-white">Ask questions across the literature</h3><p className="mt-1 text-sm text-slate-400">Retrieval searches every selected paper and shows the supporting paragraph with paper and page.</p><textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="What approaches have been used to detect fake news across these papers?" className="mt-4 min-h-[130px] w-full rounded-2xl border border-white/10 bg-slate-800 px-3 py-3 text-sm text-white outline-none" /><button onClick={ask} disabled={busy} className="mt-3 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40">Search and answer</button>{answer && <div className="mt-5 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-4"><p className="whitespace-pre-wrap text-sm leading-6 text-cyan-50">{answer.answer}</p><div className="mt-4 space-y-2">{answer.citations.map((citation, index) => <blockquote key={`${citation.document_id}-${citation.page}-${index}`} className="border-l-2 border-cyan-300 pl-3 text-xs text-slate-300">{citation.chunk}<footer className="mt-1 text-cyan-200">[{citation.title}, p. {citation.page}]</footer></blockquote>)}</div></div>}</section>}

      {activePanel === 'summary' && <section className={panel}><h3 className="text-lg font-semibold text-white">Automatic paper summary</h3><p className="mt-1 text-sm text-slate-400">Select one paper for a short abstract-style brief and a detailed research breakdown. If only one paper is uploaded, it will be used automatically.</p><button onClick={summarize} disabled={busy || (!selected.length && documents.length !== 1)} className={`${actionButton} mt-4`}>Generate summary</button>{summary ? <div className="mt-5 grid gap-5 lg:grid-cols-2"><div><h4 className="font-semibold text-cyan-200">Short summary</h4><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">{summary.short_summary || 'No short summary was returned.'}</p><h4 className="mt-5 font-semibold text-cyan-200">Keywords</h4><p className="mt-2 text-sm text-slate-300">{summary.keywords?.length ? summary.keywords.join(', ') : 'No keywords extracted.'}</p></div><div><h4 className="font-semibold text-cyan-200">Detailed summary</h4>{Object.entries(summary.detailed_summary || {}).map(([key, items]) => <div key={key} className="mt-3"><p className="text-sm font-medium capitalize text-white">{key.replaceAll('_', ' ')}</p>{renderList(Array.isArray(items) ? items : [items])}</div>)}</div></div> : <p className="mt-5 rounded-2xl border border-white/10 bg-slate-800/60 p-4 text-sm text-slate-400">No summary generated yet. Choose one paper or upload one paper, then click Generate summary.</p>}</section>}

      {activePanel === 'compare' && <section className={panel}><h3 className="text-lg font-semibold text-white">Compare 2 to 5 papers</h3><p className="mt-1 text-sm text-slate-400">Compare methodology, datasets and results, limitations, conclusions, shared themes, and distinctive themes.</p><button onClick={compare} disabled={busy} className={`${actionButton} mt-4`}>Compare selected papers</button>{comparison && <div className="mt-5 space-y-4 text-sm text-slate-300"><p><strong className="text-cyan-200">Shared themes:</strong> {comparison.shared_themes.join(', ') || 'None detected'}</p><p><strong className="text-cyan-200">Methodology:</strong> {comparison.methodology_comparison}</p><p><strong className="text-cyan-200">Datasets and results:</strong> {comparison.results_comparison}</p><p><strong className="text-cyan-200">Limitations and conclusions:</strong> {comparison.limitations_comparison}</p>{Object.entries(comparison.distinctive_themes).map(([title, items]) => <p key={title}><strong className="text-cyan-200">{title}:</strong> {items.join(', ')}</p>)}</div>}</section>}

      {activePanel === 'gaps' && <section className={panel}><h3 className="text-lg font-semibold text-white">Research gap detection</h3><p className="mt-1 text-sm text-slate-400">Surface repeated findings, underexplored topics, conflicting evidence, missing experiments, and opportunities.</p><button onClick={findGaps} disabled={busy} className={`${actionButton} mt-4`}>Detect gaps in selection</button>{gaps && <div className="mt-5 grid gap-4 md:grid-cols-2">{[['Solved or repeated themes', gaps.solved_or_repeated_themes], ['Underexplored topics', gaps.underexplored_topics], ['Conflicting evidence', gaps.conflicting_or_divergent_evidence], ['Missing experiments', gaps.missing_experiments], ['Research opportunities', gaps.research_opportunities]].map(([title, items]) => <div key={title} className="rounded-2xl border border-white/10 bg-slate-800/60 p-4"><h4 className="font-semibold text-cyan-200">{title}</h4>{renderList(items)}</div>)}</div>}</section>}

      {activePanel === 'review' && <section className={panel}><h3 className="text-lg font-semibold text-white">Literature review generator</h3><p className="mt-1 text-sm text-slate-400">Use 2 to 20 papers and organize them by topic, method, year, dataset signals, and results.</p><button onClick={generateReview} disabled={busy} className={`${actionButton} mt-4`}>Generate structured review</button>{review && <div className="mt-5"><p className="text-sm text-cyan-200">Organizing topics: {review.organizing_topics}</p><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">{review.review}</p><div className="mt-5 grid gap-3 md:grid-cols-2">{review.papers.map((paper) => <div key={paper.title} className="min-w-0 rounded-2xl border border-white/10 bg-slate-800/60 p-4 text-sm"><p className="break-words font-semibold text-white" title={paper.title}>{compactTitle(paper.title)}</p><p className="mt-1 text-slate-400">Year: {paper.year} | Topics: {paper.topics.join(', ')}</p><p className="mt-2 text-slate-300">{paper.method.join(' ')}</p></div>)}</div></div>}</section>}
      {activePanel === 'methodology' && <section className={panel}><h3 className="text-lg font-semibold text-white">Methodology extraction</h3><p className="mt-1 text-sm text-slate-400">Extract method steps, datasets, evaluation metrics, and experimental signals from one selected paper.</p><button onClick={extractMethodology} disabled={busy} className={`${actionButton} mt-4`}>Extract methodology</button>{methodology && <div className="mt-5 grid gap-4 md:grid-cols-3"><div><h4 className="font-semibold text-cyan-200">Method steps</h4>{renderList(methodology.method_steps)}</div><div><h4 className="font-semibold text-cyan-200">Datasets</h4>{renderList(methodology.datasets)}</div><div><h4 className="font-semibold text-cyan-200">Metrics</h4>{renderList(methodology.evaluation_metrics)}</div></div>}</section>}

      {activePanel === 'contradictions' && <section className={panel}><h3 className="text-lg font-semibold text-white">Contradiction detection</h3><p className="mt-1 text-sm text-slate-400">Find claims that discuss similar topics but report opposing signals. Treat these as review candidates to verify in the cited papers.</p><button onClick={detectContradictions} disabled={busy} className={`${actionButton} mt-4`}>Detect contradictions</button>{contradictions && <div className="mt-5 space-y-4">{contradictions.possible_contradictions.length ? contradictions.possible_contradictions.map((item, index) => <div key={index} className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 text-sm text-slate-300"><p className="text-amber-200">Shared topics: {item.shared_topics.join(', ')}</p><p className="mt-2"><strong>{item.paper_a}:</strong> {item.claim_a}</p><p className="mt-2"><strong>{item.paper_b}:</strong> {item.claim_b}</p></div>) : <p className="text-sm text-slate-400">No possible contradictions were detected from the extracted text.</p>}</div>}</section>}

      {activePanel === 'advanced' && <section className={panel}><h3 className="text-lg font-semibold text-white">Advanced research intelligence</h3><p className="mt-1 text-sm text-slate-400">Use one paper for visual and equation analysis, or multiple papers for ideas and a concept graph.</p><div className="mt-4 flex flex-wrap gap-2"><button onClick={analyzeVisuals} disabled={busy} className={actionButton}>Figures and tables</button><button onClick={explainPaperEquations} disabled={busy} className={actionButton}>Explain equations</button><button onClick={generateIdeas} disabled={busy} className={actionButton}>Generate research ideas</button><button onClick={buildGraph} disabled={busy} className={actionButton}>Build knowledge graph</button></div>{visuals && <div className="mt-5 grid gap-4 md:grid-cols-3"><div><h4 className="font-semibold text-cyan-200">Figures</h4>{renderList(visuals.figures.map((item) => item.description))}</div><div><h4 className="font-semibold text-cyan-200">Tables</h4>{renderList(visuals.tables.map((item) => item.description))}</div><div><h4 className="font-semibold text-cyan-200">Equation candidates</h4>{renderList(visuals.equation_candidates)}</div></div>}{equations && <div className="mt-5 space-y-3">{equations.equations.map((item, index) => <div key={index} className="rounded-2xl border border-white/10 bg-slate-800/60 p-3 text-sm"><p className="text-white">{item.equation_or_context}</p><p className="mt-1 text-slate-400">{item.explanation}</p></div>)}</div>}{ideas && <div className="mt-5 grid gap-3 md:grid-cols-2">{ideas.ideas.map((idea) => <div key={idea.title} className="rounded-2xl border border-white/10 bg-slate-800/60 p-4 text-sm"><h4 className="font-semibold text-cyan-200">{idea.title}</h4><p className="mt-2 text-slate-300">{idea.research_question}</p><p className="mt-2 text-slate-400">Experiment: {idea.suggested_experiment}</p></div>)}</div>}{knowledgeGraph && <div className="mt-5 rounded-2xl border border-white/10 bg-slate-800/60 p-4 text-sm text-slate-300"><p className="font-semibold text-cyan-200">Knowledge graph</p><p className="mt-2">{knowledgeGraph.nodes.length} nodes, {knowledgeGraph.edges.length} paper-to-concept relationships.</p><div className="mt-3 flex flex-wrap gap-2">{knowledgeGraph.nodes.slice(0, 24).map((node) => <span key={node.id} className={`rounded-full px-2 py-1 text-xs ${node.type === 'paper' ? 'bg-cyan-500/20 text-cyan-100' : 'bg-white/10 text-slate-300'}`}>{node.label}</span>)}</div></div>}</section>}
    </div>
  );
}

export default HomePage;
