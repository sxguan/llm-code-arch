'use client';

import { useEffect, useRef, useState } from 'react';
import { v4 as uuid } from 'uuid';
import Image from 'next/image';
import {
  History,
  Moon,
  Sun,
  Plus,
  ChevronRight,
  Network,
  X,
  Github,
  MessageSquareText,
  CircleAlert,
  CircleHelp,
  Box,
  Monitor,
} from 'lucide-react';
import SvgDisplay from './components/SvgDisplay';
import Landing from './components/Landing';
import Chat from './components/Chat';
import AgentPanel from './components/AgentPanel';
import useAgent from './useAgent';
import { readDiagram } from './utils';

function repoName(link) {
  return link.replace(/^https?:\/\/github.com\//, '').replace(/\.git$/, '');
}

export default function HomePage() {
  const agent = useAgent();
  const [dark, setDark] = useState(false);
  const [link, setLink] = useState('');
  const [selectedProvider, setProvider] = useState('anthropic');
  const provider = agent.origin && selectedProvider === 'anthropic' ? 'codex' : selectedProvider;
  const [sessions, setSessions] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const session = sessions.find((s) => s.id === activeId);
  const [pending, setPending] = useState(null);
  const [errorInChat, setErrorInChat] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [chat, setChat] = useState(true);
  const [popup, setPopup] = useState('');
  const dialog = useRef(null);
  const crumbs = useRef(null);
  const request = useRef(null);
  const view = session?.views.at(-1);
  useEffect(() => {
    setDark(localStorage.getItem('theme') === 'dark');
    const saved = localStorage.getItem('archlens-provider');
    if (['codex', 'claude-code'].includes(saved)) setProvider(saved);
    return () => request.current?.abort();
  }, []);
  useEffect(() => {
    if (crumbs.current) crumbs.current.scrollLeft = crumbs.current.scrollWidth;
  }, [view]);
  function open(name) {
    setPopup(name);
    dialog.current.showModal();
  }
  function cancel() {
    request.current?.abort();
    request.current = null;
    setBusy('');
    setPending(null);
  }
  function switchTo(next) {
    cancel();
    setError('');
    setLink('');
    setActiveId(next?.id);
    setChat(!window.matchMedia('(max-width: 800px)').matches);
    dialog.current.close();
  }
  function updateSession(change) {
    setSessions((prev) => prev.map((s) => (s.id === activeId ? { ...s, ...change } : s)));
  }
  async function analyze(moduleName) {
    if (request.current) return;
    if (!agent.ready) {
      open('Local agent');
      return;
    }
    const initial = !session;
    const repo = session?.repo || link.trim().replace(/\/+$/, '');
    const content = initial ? repo : session.draft.trim();
    if (initial && !/^https?:\/\/github\.com\/[\w.-]+\/[\w.-]+$/i.test(repo)) {
      setError('Enter a repository URL like https://github.com/owner/repo.');
      return;
    }
    if (!content && !moduleName) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(initial ? 'initial' : moduleName ? 'module' : 'chat');
    setError('');
    const history = moduleName ? [] : [...(session?.messages || []), { role: 'user', content }];
    if (!initial && !moduleName) setPending(history.at(-1));
    try {
      const response = await agent.request('/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          github_link: repo,
          provider: session?.provider || provider,
          history: initial ? [] : history,
          force_initial: initial,
          directory_view: Boolean(session?.notice),
          vertical_layout: window.matchMedia('(max-width: 600px)').matches,
          drill_down_module: moduleName,
          current_path: moduleName
            ? [...session.views.slice(1).map((v) => v.name), moduleName]
            : undefined,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof data.detail === 'string'
            ? data.detail
            : `Analysis failed (${response.status}). Please try again.`,
        );
      }
      if (controller.signal.aborted) return;
      const views = [...(session?.views || [])];
      if (initial || moduleName || data.svg?.trim()) {
        const svg = readDiagram(data.svg, Boolean(data.ai_notice));
        if (!initial && !moduleName) views.pop();
        views.push({
          name: moduleName || view?.name || (data.ai_notice ? 'Folders' : 'Overview'),
          svg,
        });
      }
      const messages = [
        ...(moduleName ? session.messages : history),
        { role: 'assistant', content: data.text || `Showing ${views.at(-1).name}.` },
      ];
      if (initial) {
        const next = {
          notice: data.ai_notice,
          id: uuid(),
          repo,
          provider,
          views,
          messages,
          draft: '',
        };
        setSessions((prev) => [next, ...prev]);
        switchTo(next);
      } else {
        updateSession({ views, messages, ...(!moduleName ? { draft: '' } : {}) });
      }
    } catch (e) {
      if (controller.signal.aborted) return;
      setErrorInChat(!moduleName);
      setError(
        e instanceof TypeError
          ? 'Cannot reach the analysis service. Check that the backend is running on port 8000.'
          : e.message,
      );
    } finally {
      if (request.current === controller) cancel();
    }
  }
  const alert = error && (
    <div className="error" role="alert">
      <CircleAlert size={18} />
      {error}
      <button className="icon push" aria-label="Dismiss" onClick={() => setError('')}>
        <X />
      </button>
    </div>
  );
  return (
    <div className={`app ${dark ? 'dark' : ''}`}>
      <header>
        <button className="brand" onClick={() => switchTo(null)}>
          <Image src="/mark.svg" alt="" width={32} height={32} />
          ArchLens
        </button>
        {session && (
          <span className="repo">
            <Github size={17} />
            {repoName(session.repo)}
          </span>
        )}
        <nav>
          {agent.origin && (
            <button
              className="agent-button"
              disabled={agent.checking || !!busy}
              aria-label={agent.ready ? 'Agent connected' : 'Connect agent'}
              onClick={() => open('Local agent')}
            >
              <Monitor size={17} />
              <span className={agent.ready ? 'signed-in' : ''}>
                {agent.checking ? 'Checking…' : agent.ready ? 'Agent connected' : 'Connect agent'}
              </span>
            </button>
          )}
          <button onClick={() => open('Sessions')} aria-label="Sessions">
            <History size={18} />
            <span>Sessions</span>
          </button>
          {session && (
            <button className="icon" onClick={() => open('How it works')} aria-label="Help">
              <CircleHelp />
            </button>
          )}
          <i />
          <button
            className="icon"
            aria-label={dark ? 'Light mode' : 'Dark mode'}
            onClick={() => {
              setDark(!dark);
              localStorage.setItem('theme', dark ? 'light' : 'dark');
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          {session && (
            <button className="primary" aria-label="New session" onClick={() => switchTo(null)}>
              <Plus size={17} />
              <span>New session</span>
            </button>
          )}
        </nav>
      </header>
      {!session ? (
        <Landing
          agent={agent}
          connect={() => open('Local agent')}
          provider={provider}
          onProviderChange={(next) => {
            setProvider(next);
            localStorage.setItem('archlens-provider', next);
            setError('');
          }}
          value={link}
          setValue={(v) => {
            setLink(v);
            setError('');
          }}
          busy={!!busy}
          analyze={analyze}
          error={alert}
          cancel={cancel}
          help={() => open('How it works')}
        />
      ) : (
        <main className="workspace">
          <section className="diagram">
            <div className="bar">
              <Network size={18} />
              <div className="crumbs" ref={crumbs}>
                {session.views.map(({ name }, i) => (
                  <button
                    key={i}
                    disabled={!!busy || i === session.views.length - 1}
                    onClick={() => updateSession({ views: session.views.slice(0, i + 1) })}
                  >
                    {i > 0 && <ChevronRight size={15} />}
                    {name}
                  </button>
                ))}
              </div>
              {!chat && (
                <button className="push show-chat" onClick={() => setChat(true)}>
                  <MessageSquareText size={17} />
                  Chat
                </button>
              )}
            </div>
            <SvgDisplay
              key={session.id + '-' + session.views.length}
              svg={view.svg}
              explore={analyze}
              busy={busy}
              cancel={cancel}
            />
            {(!chat || !errorInChat) && alert}
          </section>
          {chat && (
            <Chat
              notice={session.notice}
              messages={pending ? [...session.messages, pending] : session.messages}
              draft={pending ? '' : session.draft}
              edit={(draft) => updateSession({ draft })}
              send={() => analyze()}
              busy={busy}
              close={() => setChat(false)}
              cancel={cancel}
              error={errorInChat && alert}
            />
          )}
        </main>
      )}
      <dialog
        ref={dialog}
        onClose={() => setPopup('')}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
        aria-label={popup}
      >
        <div>
          <div className="bar">
            {popup}
            <button aria-label="Close" className="icon push" onClick={() => dialog.current.close()}>
              <X />
            </button>
          </div>
          {popup === 'Local agent' ? (
            <AgentPanel
              agent={agent}
              close={() => {
                setError('');
                dialog.current.close();
              }}
            />
          ) : popup === 'Sessions' ? (
            <div className="sessions">
              <button onClick={() => switchTo(null)}>
                <Plus />
                New session
              </button>
              {!sessions.length && (
                <p>
                  Your repositories will appear here after analysis. Sessions last until you reload
                  this tab.
                </p>
              )}
              {sessions.map((s) => (
                <button key={s.id} aria-current={s.id === session?.id} onClick={() => switchTo(s)}>
                  <Github />
                  {repoName(s.repo)}
                  <ChevronRight className="push" />
                </button>
              ))}
            </div>
          ) : (
            <div className="instructions">
              <p>
                <Github />
                Paste a GitHub repository URL and select Analyze to generate a map of its
                architecture.
              </p>
              <p>
                <Box />
                Hover over a component to see its connections. Select it to explore its internals
                and use the path above the map to go back.
              </p>
              <p>
                <Network />
                Drag to pan. Pinch, use the zoom buttons or press Ctrl / ⌘ while scrolling to zoom.
                Select the percentage to reset.
              </p>
              <p>
                <MessageSquareText />
                Open Chat to ask about the code. Sessions stay available until you reload this tab.
              </p>
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
