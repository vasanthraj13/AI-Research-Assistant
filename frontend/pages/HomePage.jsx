import { useEffect, useMemo, useRef, useState } from 'react';
import {
  IconSparkles,
  IconBookOpen,
  IconGitCompare,
  IconAlertTriangle,
  IconBrain,
  IconCopy,
  IconCheck,
  IconDownload,
  IconExternalLink,
  IconRefreshCw,
  IconTerminal,
  IconFileText,
  IconX,
  IconArrowRight,
} from '../components/Icons';
import DocumentSidebar from '../components/DocumentSidebar';

import { API_URL } from '../src/config';

const API = API_URL;

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Server request failed.');
  return data;
}

const PRESET_QUERIES = [
  {
    title: 'Methodologies',
    text: 'What are the primary methodologies used across these papers?',
    color: 'text-blue-600 bg-blue-50 border-blue-100',
  },
  {
    title: 'Limitations',
    text: 'Summarize the key limitations and open research challenges.',
    color: 'text-amber-600 bg-amber-50 border-amber-100',
  },
  {
    title: 'Datasets & Metrics',
    text: 'What datasets and evaluation metrics were employed?',
    color: 'text-emerald-600 bg-emerald-50 border-emerald-100',
  },
  {
    title: 'Conflicting Findings',
    text: 'Identify conflicting evidence or divergent conclusions.',
    color: 'text-purple-600 bg-purple-50 border-purple-100',
  },
];

const FOLLOW_UP_CHIPS = [
  'Summarize this in bullet points',
  'Explain this in simpler terms',
  'What are the limitations mentioned?',
];

function HomePage({ user, onStatus }) {
  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState([]);
  const [activeTab, setActiveTab] = useState('ask');
  const [deepSubTab, setDeepSubTab] = useState('methodology');

  // Chat state
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [expandedSources, setExpandedSources] = useState({});
  const chatEndRef = useRef(null);

  // Other tools form states
  const [equationQuestion, setEquationQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyFeature, setBusyFeature] = useState('');
  const [featureError, setFeatureError] = useState('');
  const [copiedId, setCopiedId] = useState('');

  // Result state for non-chat tabs
  const [activeResult, setActiveResult] = useState(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatBusy]);

  const loadWorkspace = async () => {
    try {
      const data = await request(`/documents/?search=${encodeURIComponent(search)}`);
      setDocuments(data.documents || []);
    } catch (err) {
      onStatus?.(err.message);
    }
  };

  useEffect(() => {
    loadWorkspace();
    const refresh = () => loadWorkspace();
    window.addEventListener('documents-changed', refresh);
    return () => window.removeEventListener('documents-changed', refresh);
  }, [search]);

  const toggleDocument = (id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const selectAllDocuments = () => setSelected(documents.map((d) => d.id));
  const clearSelection = () => setSelected([]);

  const selectedDocs = useMemo(
    () => documents.filter((d) => selected.includes(d.id)),
    [documents, selected]
  );

  const totalWords = useMemo(
    () => documents.reduce((sum, doc) => sum + (doc.word_count || 0), 0),
    [documents]
  );

  const totalPages = useMemo(
    () => documents.reduce((sum, doc) => sum + (doc.page_count || 0), 0),
    [documents]
  );

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 2000);
  };

  const runFeature = async (featureName, runnerFn, statusMsg) => {
    setBusy(true);
    setBusyFeature(featureName);
    setFeatureError('');

    try {
      const resultData = await runnerFn();
      if (resultData) {
        const resultId = `research-result-${Date.now()}`;
        const payload = {
          feature: featureName,
          result: resultData,
          createdAt: new Date().toISOString(),
          selectedPaperTitles: selectedDocs.map((d) => d.title),
        };
        localStorage.setItem(resultId, JSON.stringify(payload));

        setActiveResult({
          id: resultId,
          feature: featureName,
          data: resultData,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });

        if (statusMsg) onStatus?.(statusMsg);
      }
    } catch (err) {
      setFeatureError(err.message || 'Operation failed.');
      onStatus?.(err.message);
    } finally {
      setBusy(false);
      setBusyFeature('');
    }
  };

  const handleAsk = async (overrideText) => {
    const queryText = (typeof overrideText === 'string' ? overrideText : question).trim();
    if (!queryText || chatBusy) return;

    const targetIds = selected.length > 0 ? selected : documents.map((d) => d.id);
    if (targetIds.length === 0) {
      setFeatureError('Upload at least one PDF or TXT paper first so I can answer from it.');
      return;
    }

    setFeatureError('');
    setQuestion('');

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: queryText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const historyPayload = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setChatBusy(true);
    onStatus?.('Thinking...');

    try {
      const data = await request('/rag/', {
        method: 'POST',
        body: JSON.stringify({
          query: queryText,
          document_ids: targetIds,
          user_email: user?.email,
          history: historyPayload,
        }),
      });

      const assistantMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.answer || "I couldn't find a clear answer in the provided documents.",
        citations: data.citations || [],
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
      onStatus?.('Answer ready.');
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: `Sorry, I ran into an error: ${err.message || 'Could not reach the server.'}`,
          citations: [],
          isError: true,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      onStatus?.('Could not get response.');
    } finally {
      setChatBusy(false);
    }
  };

  const toggleSources = (msgId) => {
    setExpandedSources((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const handleSummarize = () => {
    const targetId = selected.length === 1 ? selected[0] : documents.length === 1 ? documents[0].id : null;
    if (!targetId) {
      setFeatureError('Select exactly one paper to generate a summary.');
      return;
    }
    runFeature(
      'summary',
      async () => {
        const data = await request('/academic/summary', {
          method: 'POST',
          body: JSON.stringify({ document_id: targetId }),
        });
        return data.summary;
      },
      'Summary generated.'
    );
  };

  const handleCompare = () => {
    if (selected.length < 2 || selected.length > 5) {
      setFeatureError('Select between 2 and 5 papers to compare.');
      return;
    }
    runFeature(
      'compare',
      async () => {
        const data = await request('/academic/compare', {
          method: 'POST',
          body: JSON.stringify({ document_ids: selected }),
        });
        return data.comparison;
      },
      'Comparison matrix ready.'
    );
  };

  const handleGaps = () => {
    if (selected.length < 2) {
      setFeatureError('Select at least 2 papers to detect research gaps.');
      return;
    }
    runFeature(
      'gaps',
      async () => {
        const data = await request('/academic/gaps', {
          method: 'POST',
          body: JSON.stringify({ document_ids: selected }),
        });
        return data.gaps;
      },
      'Research gaps identified.'
    );
  };

  const handleContradictions = () => {
    if (selected.length < 2) {
      setFeatureError('Select at least 2 papers to find conflicting claims.');
      return;
    }
    runFeature(
      'contradictions',
      async () => {
        const data = await request('/academic/contradictions', {
          method: 'POST',
          body: JSON.stringify({ document_ids: selected }),
        });
        return data.contradictions;
      },
      'Contradiction check complete.'
    );
  };

  const handleLiteratureReview = () => {
    if (selected.length < 2) {
      setFeatureError('Select at least 2 papers to generate a literature review.');
      return;
    }
    runFeature(
      'review',
      async () => {
        const data = await request('/academic/literature-review', {
          method: 'POST',
          body: JSON.stringify({ document_ids: selected }),
        });
        return data.literature_review;
      },
      'Literature review ready.'
    );
  };

  const handleDownloadReview = async () => {
    if (selected.length < 2) {
      setFeatureError('Select at least two papers before exporting.');
      return;
    }
    try {
      const response = await fetch(`${API}/academic/literature-review/download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document_ids: selected }),
      });
      if (!response.ok) throw new Error('Could not download literature review.');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `literature-review-${new Date().toISOString().slice(0, 10)}.md`;
      link.click();
      URL.revokeObjectURL(url);
      onStatus?.('Review exported as Markdown.');
    } catch (err) {
      setFeatureError(err.message);
    }
  };

  const handleMethodology = () => {
    if (selected.length !== 1) {
      setFeatureError('Select exactly one paper for methodology extraction.');
      return;
    }
    runFeature(
      'methodology',
      async () => {
        const data = await request('/academic/methodology', {
          method: 'POST',
          body: JSON.stringify({ document_id: selected[0] }),
        });
        return data.methodology;
      },
      'Methodology extracted.'
    );
  };

  const handleEquations = () => {
    if (selected.length !== 1) {
      setFeatureError('Select exactly one paper to analyze equations.');
      return;
    }
    runFeature(
      'equations',
      async () => {
        const data = await request('/academic/equations', {
          method: 'POST',
          body: JSON.stringify({ document_id: selected[0], question: equationQuestion }),
        });
        return data.equations;
      },
      'Equations explained.'
    );
  };

  const handleVisuals = () => {
    if (selected.length !== 1) {
      setFeatureError('Select exactly one paper to extract figures and tables.');
      return;
    }
    runFeature(
      'visuals',
      async () => {
        const data = await request('/academic/visuals', {
          method: 'POST',
          body: JSON.stringify({ document_id: selected[0] }),
        });
        return data.visuals;
      },
      'Figures and tables extracted.'
    );
  };

  const handleIdeas = () => {
    if (selected.length < 2) {
      setFeatureError('Select at least 2 papers to generate research ideas.');
      return;
    }
    runFeature(
      'ideas',
      async () => {
        const data = await request('/academic/ideas', {
          method: 'POST',
          body: JSON.stringify({ document_ids: selected }),
        });
        return data.ideas;
      },
      'Research ideas generated.'
    );
  };

  const handleKnowledgeGraph = () => {
    if (selected.length === 0) {
      setFeatureError('Select at least one paper to build a knowledge graph.');
      return;
    }
    runFeature(
      'knowledge-graph',
      async () => {
        const data = await request('/academic/knowledge-graph', {
          method: 'POST',
          body: JSON.stringify({ document_ids: selected }),
        });
        return data.knowledge_graph;
      },
      'Knowledge graph built.'
    );
  };

  const TABS = [
    { id: 'ask', label: 'Ask AI', icon: IconTerminal },
    { id: 'summary', label: 'Summary', icon: IconFileText },
    { id: 'compare', label: 'Compare', icon: IconGitCompare },
    { id: 'gaps', label: 'Gaps & Conflicts', icon: IconAlertTriangle },
    { id: 'review', label: 'Lit Review', icon: IconBookOpen },
    { id: 'deep', label: 'Deep Tools', icon: IconBrain },
  ];

  const QUICK_ACTIONS = [
    {
      id: 'ask',
      title: 'Ask Across Papers',
      desc: 'Get grounded answers with exact page citations.',
      icon: IconSparkles,
      accent: 'bg-blue-50 text-blue-600 border-blue-100',
    },
    {
      id: 'summary',
      title: 'Summarize a Paper',
      desc: 'Turn dense PDFs into crisp structured takeaways.',
      icon: IconFileText,
      accent: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      id: 'compare',
      title: 'Compare Papers',
      desc: 'Inspect methodologies, datasets, and findings side by side.',
      icon: IconGitCompare,
      accent: 'bg-purple-50 text-purple-600 border-purple-100',
    },
    {
      id: 'review',
      title: 'Literature Review',
      desc: 'Generate a cohesive synthesis and export as Markdown.',
      icon: IconBookOpen,
      accent: 'bg-amber-50 text-amber-600 border-amber-100',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top Welcome & KPI Metrics Strip */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-blue-600 mb-1">
            Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Research Workspace
          </h1>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="dev-card px-3.5 py-2.5 min-w-[105px]">
            <p className="text-[11px] font-medium text-slate-500">Papers</p>
            <p className="text-lg font-semibold text-slate-900 leading-tight mt-0.5">
              {documents.length}
            </p>
          </div>
          <div className="dev-card px-3.5 py-2.5 min-w-[105px]">
            <p className="text-[11px] font-medium text-slate-500">Selected</p>
            <p className="text-lg font-semibold text-blue-600 leading-tight mt-0.5">
              {selected.length}
            </p>
          </div>
          <div className="dev-card px-3.5 py-2.5 min-w-[115px]">
            <p className="text-[11px] font-medium text-slate-500">Indexed</p>
            <p className="text-lg font-semibold text-slate-900 leading-tight mt-0.5">
              {totalWords >= 1000 ? `${(totalWords / 1000).toFixed(1)}k` : totalWords}
              <span className="text-[11px] font-normal text-slate-400 ml-1">w</span>
            </p>
          </div>
        </div>
      </section>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 h-[calc(100vh-205px)] min-h-[480px] sticky top-20">
          <DocumentSidebar
            documents={documents}
            selected={selected}
            onToggleDocument={toggleDocument}
            onSelectAll={selectAllDocuments}
            onClearSelection={clearSelection}
            search={search}
            onSearchChange={setSearch}
            onStatus={onStatus}
            onUploaded={() => loadWorkspace()}
          />
        </div>

        {/* Right Workbench */}
        <div className="lg:col-span-8 space-y-4">
          {featureError && (
            <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs shadow-sm">
              <div className="flex items-center gap-2">
                <IconAlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span className="font-medium">{featureError}</span>
              </div>
              <button onClick={() => setFeatureError('')} className="text-rose-500 hover:text-rose-800">
                <IconX className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Workbench Container */}
          <div className="dev-card overflow-hidden">
            {/* Segmented Pill Navigation */}
            <div className="p-2.5 border-b border-slate-100 bg-slate-50/70 overflow-x-auto">
              <div className="inline-flex items-center gap-1 min-w-full sm:min-w-0">
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => {
                        setActiveTab(tab.id);
                        setFeatureError('');
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                        isActive
                          ? 'tab-active'
                          : 'text-slate-500 hover:text-slate-900 hover:bg-white/60'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Context Bar */}
            <div className="px-5 py-2.5 bg-white border-b border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-2 truncate">
                <span className="text-[11px] font-medium text-slate-400">Active papers:</span>
                {selectedDocs.length === 0 ? (
                  <span className="text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full text-[11px] font-medium">
                    Select from library
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5 overflow-hidden">
                    <span className="font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full text-[11px]">
                      {selectedDocs.length} selected
                    </span>
                    <span className="text-slate-500 truncate max-w-xs">
                      {selectedDocs.map((d) => d.title).join(', ')}
                    </span>
                  </div>
                )}
              </div>

              <span className="hidden sm:inline text-[11px] text-slate-400 font-mono">
                {totalPages} {totalPages === 1 ? 'page' : 'pages'} total
              </span>
            </div>

            {/* Tab 1: Ask AI Chatbot */}
            {activeTab === 'ask' && (
              <div className="flex flex-col">
                {/* Chat Header */}
                <div className="px-5 py-2.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/40">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                    <span className="font-semibold text-slate-800">Research Assistant</span>
                    <span className="text-slate-400">
                      · {selected.length > 0 ? `${selected.length} selected` : `Searching all ${documents.length} papers`}
                    </span>
                  </div>
                  {messages.length > 0 && (
                    <button
                      onClick={() => {
                        setMessages([]);
                        setExpandedSources({});
                      }}
                      className="text-[11px] font-medium text-slate-500 hover:text-rose-600 transition"
                    >
                      Clear chat
                    </button>
                  )}
                </div>

                {/* Chat Messages Thread */}
                <div className="p-5 space-y-4 max-h-[430px] min-h-[290px] overflow-y-auto bg-gradient-to-b from-slate-50/30 to-white">
                  {messages.length === 0 ? (
                    <div className="py-4 space-y-5">
                      <div className="text-center max-w-md mx-auto space-y-1.5">
                        <div className="h-11 w-11 mx-auto rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm flex items-center justify-center">
                          <IconSparkles className="w-5 h-5" />
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          Ask anything about your papers
                        </h3>
                        <p className="text-xs text-slate-500">
                          Have a conversation, ask follow-up questions, and get answers grounded directly in your uploaded documents.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {PRESET_QUERIES.map((preset) => (
                          <button
                            key={preset.title}
                            onClick={() => handleAsk(preset.text)}
                            className="group text-left p-3 rounded-xl border border-slate-200/80 bg-white hover:border-blue-300 hover:bg-blue-50/30 hover:shadow-sm transition-all"
                          >
                            <span className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded-md border mb-1 ${preset.color}`}>
                              {preset.title}
                            </span>
                            <p className="text-xs text-slate-600 group-hover:text-slate-900 line-clamp-2 leading-snug">
                              {preset.text}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((msg, idx) => (
                      <div
                        key={msg.id}
                        className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        {msg.role === 'assistant' && (
                          <div className="h-7 w-7 shrink-0 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center mt-0.5 shadow-sm">
                            <IconSparkles className="w-3.5 h-3.5" />
                          </div>
                        )}

                        <div className={`max-w-[85%] space-y-2 ${msg.role === 'user' ? 'items-end flex flex-col' : ''}`}>
                          <div
                            className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                              msg.role === 'user'
                                ? 'bg-slate-900 text-white rounded-br-sm shadow-sm'
                                : msg.isError
                                ? 'bg-rose-50 border border-rose-200 text-rose-700 rounded-bl-sm'
                                : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-sm'
                            }`}
                          >
                            {msg.content}
                          </div>

                          {/* Assistant message actions + sources */}
                          {msg.role === 'assistant' && !msg.isError && (
                            <div className="flex flex-wrap items-center gap-2 pl-1">
                              <button
                                onClick={() => copyToClipboard(msg.content, msg.id)}
                                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-700 transition"
                              >
                                {copiedId === msg.id ? (
                                  <>
                                    <IconCheck className="w-3 h-3 text-emerald-600" />
                                    <span className="text-emerald-600">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <IconCopy className="w-3 h-3" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>

                              {msg.citations && msg.citations.length > 0 && (
                                <button
                                  onClick={() => toggleSources(msg.id)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-800 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full transition"
                                >
                                  <IconFileText className="w-3 h-3" />
                                  <span>
                                    {expandedSources[msg.id] ? 'Hide' : 'View'} {msg.citations.length} source{msg.citations.length === 1 ? '' : 's'}
                                  </span>
                                </button>
                              )}

                              <span className="text-[10px] text-slate-400 ml-auto">{msg.time}</span>
                            </div>
                          )}

                          {/* Expandable citation list */}
                          {msg.role === 'assistant' && expandedSources[msg.id] && msg.citations?.length > 0 && (
                            <div className="space-y-1.5 pt-1 w-full">
                              {msg.citations.map((c, i) => (
                                <div
                                  key={i}
                                  className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/80 text-xs text-slate-700 space-y-1"
                                >
                                  <div className="flex items-start gap-2">
                                    <span className="h-4 w-4 shrink-0 rounded bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center mt-0.5">
                                      {i + 1}
                                    </span>
                                    <p className="leading-snug text-slate-600">"{c.chunk}"</p>
                                  </div>
                                  <div className="flex items-center gap-1.5 pl-6 text-[10px] text-slate-500">
                                    <span className="font-semibold text-slate-700 truncate max-w-[200px]">{c.title}</span>
                                    <span>·</span>
                                    <span className="bg-white border border-slate-200 px-1.5 py-0.2 rounded font-medium">Page {c.page}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Follow-up suggestions on latest AI response */}
                          {msg.role === 'assistant' && !msg.isError && idx === messages.length - 1 && !chatBusy && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {FOLLOW_UP_CHIPS.map((chip) => (
                                <button
                                  key={chip}
                                  onClick={() => handleAsk(chip)}
                                  className="text-[11px] px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-700 hover:bg-blue-50/40 transition"
                                >
                                  {chip}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}

                  {/* Typing Indicator */}
                  {chatBusy && (
                    <div className="flex items-start gap-2.5">
                      <div className="h-7 w-7 shrink-0 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                        <IconSparkles className="w-3.5 h-3.5" />
                      </div>
                      <div className="rounded-2xl rounded-bl-sm bg-white border border-slate-200 px-4 py-3 shadow-sm flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '0ms' }}></span>
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '300ms' }}></span>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Chat Composer */}
                <div className="p-3.5 border-t border-slate-200 bg-white">
                  <div className="flex items-end gap-2">
                    <textarea
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleAsk();
                        }
                      }}
                      placeholder="Ask a question or follow up... (Enter to send, Shift+Enter for new line)"
                      rows={1}
                      className="flex-1 dev-input px-3.5 py-2.5 resize-none text-sm bg-slate-50/70 focus:bg-white max-h-32"
                    />
                    <button
                      onClick={() => handleAsk()}
                      disabled={chatBusy || !question.trim()}
                      className="dev-btn-primary h-[42px] px-4 shrink-0"
                    >
                      {chatBusy ? (
                        <IconRefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <span>Send</span>
                          <IconArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Summary */}
            {activeTab === 'summary' && (
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Executive Summary</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Generate a concise breakdown of key findings, methods, and keywords.
                    </p>
                  </div>
                  <button
                    onClick={handleSummarize}
                    disabled={busy || (selected.length !== 1 && documents.length !== 1)}
                    className="dev-btn-primary shrink-0"
                  >
                    {busy && busyFeature === 'summary' ? (
                      <IconRefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <IconFileText className="w-3.5 h-3.5" />
                    )}
                    <span>Summarize</span>
                  </button>
                </div>
                {selected.length !== 1 && documents.length !== 1 && (
                  <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs">
                    Select exactly 1 paper from your library to summarize.
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Compare */}
            {activeTab === 'compare' && (
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Side-by-Side Comparison</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Compare methodology, datasets, results, and limitations across 2–5 papers.
                    </p>
                  </div>
                  <button
                    onClick={handleCompare}
                    disabled={busy || selected.length < 2 || selected.length > 5}
                    className="dev-btn-primary shrink-0"
                  >
                    {busy && busyFeature === 'compare' ? (
                      <IconRefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <IconGitCompare className="w-3.5 h-3.5" />
                    )}
                    <span>Compare ({selected.length})</span>
                  </button>
                </div>
                {(selected.length < 2 || selected.length > 5) && (
                  <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 text-xs">
                    Select between <strong className="text-slate-900">2 and 5 papers</strong> from the library.
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Gaps & Contradictions */}
            {activeTab === 'gaps' && (
              <div className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Gaps & Contradictions</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Surface underexplored topics, missing validation, and conflicting claims.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={handleGaps}
                      disabled={busy || selected.length < 2}
                      className="dev-btn-secondary"
                    >
                      <IconAlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                      <span>Find Gaps</span>
                    </button>
                    <button
                      onClick={handleContradictions}
                      disabled={busy || selected.length < 2}
                      className="dev-btn-primary"
                    >
                      <IconGitCompare className="w-3.5 h-3.5" />
                      <span>Contradictions</span>
                    </button>
                  </div>
                </div>
                {selected.length < 2 && (
                  <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 text-xs">
                    Select <strong className="text-slate-900">2 or more papers</strong> to analyze.
                  </div>
                )}
              </div>
            )}

            {/* Tab 5: Lit Review */}
            {activeTab === 'review' && (
              <div className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Literature Review</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Synthesize shared themes and references with one-click Markdown export.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={handleDownloadReview}
                      disabled={busy || selected.length < 2}
                      className="dev-btn-secondary"
                    >
                      <IconDownload className="w-3.5 h-3.5" />
                      <span>Export .md</span>
                    </button>
                    <button
                      onClick={handleLiteratureReview}
                      disabled={busy || selected.length < 2}
                      className="dev-btn-primary"
                    >
                      <IconBookOpen className="w-3.5 h-3.5" />
                      <span>Generate</span>
                    </button>
                  </div>
                </div>
                {selected.length < 2 && (
                  <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 text-xs">
                    Select at least 2 papers to generate a review.
                  </div>
                )}
              </div>
            )}

            {/* Tab 6: Deep Tools */}
            {activeTab === 'deep' && (
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3">
                  {[
                    { id: 'methodology', label: 'Methodology' },
                    { id: 'equations', label: 'Equations' },
                    { id: 'visuals', label: 'Figures & Tables' },
                    { id: 'ideas', label: 'Research Ideas' },
                    { id: 'graph', label: 'Knowledge Graph' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      onClick={() => setDeepSubTab(st.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                        deepSubTab === st.id
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {deepSubTab === 'methodology' && (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900">Methodology Extraction</h4>
                      <p className="text-xs text-slate-500">Pull out datasets, evaluation metrics, and experimental steps.</p>
                    </div>
                    <button onClick={handleMethodology} disabled={busy || selected.length !== 1} className="dev-btn-primary">
                      Extract
                    </button>
                  </div>
                )}
                {deepSubTab === 'equations' && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={equationQuestion}
                      onChange={(e) => setEquationQuestion(e.target.value)}
                      placeholder="Optional: Ask about a specific formula or loss function..."
                      className="w-full dev-input px-3.5 py-2.5 text-xs"
                    />
                    <div className="flex justify-end">
                      <button onClick={handleEquations} disabled={busy || selected.length !== 1} className="dev-btn-primary">
                        Explain Equations
                      </button>
                    </div>
                  </div>
                )}
                {deepSubTab === 'visuals' && (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900">Figures & Tables</h4>
                      <p className="text-xs text-slate-500">Extract figure/table captions and reading checklists.</p>
                    </div>
                    <button onClick={handleVisuals} disabled={busy || selected.length !== 1} className="dev-btn-primary">
                      Extract
                    </button>
                  </div>
                )}
                {deepSubTab === 'ideas' && (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900">Research Ideas</h4>
                      <p className="text-xs text-slate-500">Discover untested questions across 2 or more papers.</p>
                    </div>
                    <button onClick={handleIdeas} disabled={busy || selected.length < 2} className="dev-btn-primary">
                      Generate
                    </button>
                  </div>
                )}
                {deepSubTab === 'graph' && (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900">Knowledge Graph</h4>
                      <p className="text-xs text-slate-500">Map shared concepts across selected papers.</p>
                    </div>
                    <button onClick={handleKnowledgeGraph} disabled={busy || selected.length === 0} className="dev-btn-primary">
                      Build Graph
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Results Inspector OR Quick-Launch Cards (shown on tool tabs) */}
          {activeTab !== 'ask' && (activeResult ? (
            <div className="dev-card p-5">
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-50"></span>
                  <h3 className="text-sm font-semibold text-slate-900 capitalize">
                    {activeResult.feature.replace('-', ' ')} Result
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    {activeResult.timestamp}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      copyToClipboard(
                        typeof activeResult.data === 'string'
                          ? activeResult.data
                          : JSON.stringify(activeResult.data, null, 2),
                        activeResult.id
                      )
                    }
                    className="dev-btn-secondary text-xs py-1.5 px-2.5"
                  >
                    {copiedId === activeResult.id ? (
                      <>
                        <IconCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <IconCopy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <a
                    href={`/results/${activeResult.feature}?id=${encodeURIComponent(activeResult.id)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="dev-btn-secondary text-xs py-1.5 px-2.5"
                  >
                    <IconExternalLink className="w-3.5 h-3.5" />
                    <span>Open Tab</span>
                  </a>
                </div>
              </div>

              <div className="mt-4">
                <ResultContentRenderer feature={activeResult.feature} data={activeResult.data} />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {QUICK_ACTIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setFeatureError('');
                    }}
                    className="dev-card-interactive p-4 text-left group flex items-start gap-3"
                  >
                    <div className={`h-9 w-9 shrink-0 rounded-xl border flex items-center justify-center ${item.accent}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-semibold text-slate-900">{item.title}</h4>
                        <IconArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 transition" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ResultContentRenderer({ feature, data }) {
  if (!data) return null;

  if (feature === 'ask') {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider">
              Answer
            </p>
            {data.pipeline?.cache_hit && (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Instant result
              </span>
            )}
          </div>
          <div className="text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
            {data.answer}
          </div>
        </div>

        {data.citations && data.citations.length > 0 && (
          <div>
            <h4 className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
              Sources ({data.citations.length})
            </h4>
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {data.citations.map((c, i) => {
                const pct = Math.min(100, Math.max(15, Math.round((c.rerank_score ?? c.score ?? 0.5) * 100)));
                return (
                  <div
                    key={i}
                    className="p-3.5 rounded-xl border border-slate-200/80 bg-white text-xs text-slate-700 space-y-2"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="h-5 w-5 shrink-0 rounded-md bg-blue-50 border border-blue-200 text-blue-700 font-mono text-[10px] font-semibold flex items-center justify-center">
                        {i + 1}
                      </span>
                      <p className="text-slate-700 leading-relaxed flex-1">"{c.chunk}"</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pl-7 text-[11px]">
                      <span className="font-semibold text-slate-800">{c.title}</span>
                      <span className="bg-slate-100 px-1.5 py-0.5 rounded-md font-medium text-slate-600">
                        Page {c.page}
                      </span>
                      {c.section && c.section !== 'General' && (
                        <span className="text-slate-400">· {c.section}</span>
                      )}
                      <div className="ml-auto flex items-center gap-1.5">
                        <div className="w-14 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">{pct}%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (feature === 'summary') {
    return (
      <div className="space-y-4 text-xs">
        {data.title && (
          <div className="border-b border-slate-100 pb-2">
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Paper</span>
            <h4 className="text-sm font-semibold text-slate-900 mt-0.5">{data.title}</h4>
          </div>
        )}
        <div>
          <h5 className="font-semibold text-blue-700 uppercase tracking-wider text-[11px] mb-1.5">
            Executive Summary
          </h5>
          <p className="text-slate-700 leading-relaxed text-sm whitespace-pre-wrap bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
            {data.short_summary || 'No summary text available.'}
          </p>
        </div>
        {data.keywords && data.keywords.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {data.keywords.map((kw, i) => (
              <span key={i} className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                {kw}
              </span>
            ))}
          </div>
        )}
        {data.detailed_summary && Object.keys(data.detailed_summary).length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            {Object.entries(data.detailed_summary).map(([k, v]) => (
              <div key={k} className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/80">
                <p className="font-semibold text-slate-800 capitalize mb-1.5">{k.replace(/_/g, ' ')}</p>
                {Array.isArray(v) ? (
                  <ul className="list-disc list-inside space-y-1 text-slate-600">
                    {v.map((item, idx) => <li key={idx}>{item}</li>)}
                  </ul>
                ) : (
                  <p className="text-slate-600">{String(v)}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (feature === 'compare') {
    return (
      <div className="space-y-4 text-xs">
        {data.shared_themes && (
          <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200">
            <span className="font-semibold text-blue-700 uppercase tracking-wider text-[11px]">Shared Themes</span>
            <p className="mt-1 text-slate-800 font-medium">
              {Array.isArray(data.shared_themes) ? data.shared_themes.join(', ') : data.shared_themes}
            </p>
          </div>
        )}
        {data.papers && data.papers.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.papers.map((p, idx) => (
              <div key={p.document_id || idx} className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  Paper {idx + 1}
                </span>
                <h5 className="font-semibold text-slate-900 line-clamp-2">{p.title}</h5>
                <p className="text-slate-600 line-clamp-3 leading-relaxed">{p.short_summary}</p>
              </div>
            ))}
          </div>
        )}
        {data.methodology_comparison && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <p className="font-semibold text-slate-800 mb-1">Methodology Comparison</p>
            <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">{data.methodology_comparison}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <pre className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 overflow-x-auto">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

export default HomePage;
