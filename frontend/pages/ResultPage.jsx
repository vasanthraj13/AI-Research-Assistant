import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

const panel = 'dev-card p-6';
const titles = {
  ask: 'Answer across papers',
  summary: 'Paper summary',
  compare: 'Paper comparison',
  gaps: 'Research gaps',
  review: 'Literature review',
  methodology: 'Methodology extraction',
  contradictions: 'Contradictions',
  visuals: 'Figures and tables',
  equations: 'Equation explanation',
  ideas: 'Research ideas',
  'knowledge-graph': 'Knowledge graph',
};

function List({ items }) {
  if (!Array.isArray(items) || !items.length) return <p className="text-sm text-slate-500">No evidence extracted.</p>;
  return (
    <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-slate-700">
      {items.map((item, index) => (
        <li key={`${index}-${String(item)}`}>{typeof item === 'string' ? item : JSON.stringify(item)}</li>
      ))}
    </ul>
  );
}

function ResultPage() {
  const [params] = useSearchParams();
  const stored = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(params.get('id')) || 'null');
    } catch {
      return null;
    }
  }, [params]);
  const result = stored?.result;
  const feature = stored?.feature || 'analysis';

  if (!result) {
    return (
      <section className={panel}>
        <h2 className="text-xl font-semibold text-slate-900">Result unavailable</h2>
        <p className="mt-2 text-sm text-slate-500">Return to the workspace and run the analysis again.</p>
        <Link to="/" className="mt-5 dev-btn-primary text-xs">
          Back to workspace
        </Link>
      </section>
    );
  }

  return (
    <main className="grid gap-5">
      <header className={panel}>
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-600">Research result</p>
        <h1 className="mt-1.5 text-2xl font-semibold text-slate-900">{titles[feature] || 'Analysis result'}</h1>
        <p className="mt-1 text-sm text-slate-500">Dedicated full-page view for reading grounded citations and paper evidence.</p>
        <Link to="/" className="mt-4 inline-block text-xs font-medium text-blue-600 hover:text-blue-800 underline">
          ← Back to workspace
        </Link>
      </header>
      {renderResult(feature, result)}
    </main>
  );
}

function renderResult(feature, result) {
  if (feature === 'summary') {
    return (
      <section className={panel}>
        <h2 className="text-lg font-semibold text-slate-900">{result.title}</h2>
        <h3 className="mt-5 text-sm font-semibold text-slate-800">Short summary</h3>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{result.short_summary}</p>
        <h3 className="mt-6 text-sm font-semibold text-slate-800">Detailed breakdown</h3>
        {Object.entries(result.detailed_summary || {}).map(([key, value]) => (
          <div key={key} className="mt-4">
            <h4 className="font-medium capitalize text-blue-700 text-sm">{key.replaceAll('_', ' ')}</h4>
            <List items={Array.isArray(value) ? value : [value]} />
          </div>
        ))}
      </section>
    );
  }
  if (feature === 'compare') {
    return (
      <section className="grid gap-5 md:grid-cols-2">
        {result.papers?.map((paper, index) => (
          <article key={paper.document_id} className={panel}>
            <p className="font-mono text-[11px] uppercase text-blue-600 font-semibold">Paper {index + 1}</p>
            <h2 className="mt-1.5 text-lg font-semibold text-slate-900">{paper.title}</h2>
            <p className="mt-3 text-sm text-slate-700">{paper.short_summary}</p>
            <h3 className="mt-5 text-sm font-semibold text-slate-800">Methodology</h3>
            <List items={paper.methodology} />
            <h3 className="mt-5 text-sm font-semibold text-slate-800">Results and limitations</h3>
            <List items={[...(paper.datasets_and_results || []), ...(paper.limitations || [])]} />
          </article>
        ))}
        <article className={`${panel} md:col-span-2`}>
          <h2 className="text-lg font-semibold text-slate-900">Shared and distinctive themes</h2>
          <p className="mt-2 text-sm text-slate-700">Shared: {result.shared_themes?.join(', ') || 'None detected'}</p>
          <pre className="mt-4 whitespace-pre-wrap text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">{result.methodology_comparison}</pre>
        </article>
      </section>
    );
  }
  if (feature === 'ask') {
    return (
      <section className={panel}>
        <h2 className="text-lg font-semibold text-slate-900">Grounded answer</h2>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-700">{result.answer}</p>
        <h3 className="mt-6 text-sm font-semibold text-slate-800">Sources</h3>
        {result.citations?.map((citation, index) => (
          <blockquote key={index} className="mt-3 border-l-2 border-blue-500 bg-slate-50 rounded-r-lg p-3 pl-4 text-sm text-slate-700">
            {citation.chunk}
            <footer className="mt-1.5 font-mono text-xs text-blue-700">
              [{citation.title}, p. {citation.page}{citation.section ? ` · ${citation.section}` : ''}]
            </footer>
          </blockquote>
        ))}
      </section>
    );
  }
  if (feature === 'review') {
    return (
      <section className={panel}>
        <h2 className="text-lg font-semibold text-slate-900">{result.title}</h2>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-700">{result.review}</p>
        <h3 className="mt-6 text-sm font-semibold text-slate-800">Paper references</h3>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {result.papers?.map((paper) => (
            <article key={paper.title} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h4 className="font-semibold text-slate-900">{paper.title}</h4>
              <p className="mt-2 text-sm text-slate-600">{paper.abstract_summary}</p>
              <div className="mt-3 flex gap-3 text-xs font-medium">
                <a className="text-blue-600 hover:underline" target="_blank" rel="noreferrer" href={paper.reference_links?.title_search}>Google Scholar</a>
                <a className="text-blue-600 hover:underline" target="_blank" rel="noreferrer" href={paper.reference_links?.semantic_scholar}>Semantic Scholar</a>
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  }
  return (
    <section className={panel}>
      <h2 className="text-lg font-semibold text-slate-900">{titles[feature]}</h2>
      <div className="mt-5 space-y-5">
        {Object.entries(result)
          .filter(([key]) => key !== 'status')
          .map(([key, value]) => (
            <div key={key}>
              <h3 className="font-semibold capitalize text-blue-700 text-sm">{key.replaceAll('_', ' ')}</h3>
              {Array.isArray(value) ? (
                <List items={value} />
              ) : (
                <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                  {typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)}
                </pre>
              )}
            </div>
          ))}
      </div>
    </section>
  );
}

export default ResultPage;
