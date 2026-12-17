import { useEffect, useState } from 'react';
import { ArrowRight, CircleHelp, Github, LoaderCircle, RefreshCw } from 'lucide-react';
import Blueprint from './Blueprint';

const examples = [
  [
    'facebook/react',
    'React',
    <svg key="react" viewBox="-12 -12 24 24" fill="none" stroke="#00aeda" strokeWidth="1.2">
      <circle r="2" fill="#00aeda" stroke="none" />
      {[0, 60, 120].map((a) => (
        <ellipse key={a} rx="11" ry="4.2" transform={`rotate(${a})`} />
      ))}
    </svg>,
  ],
  [
    'vercel/next.js',
    'Next.js',
    <svg key="next" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="12" fill="#151515" />
      <path d="M7 17V7L18 22M16 7V15" stroke="white" strokeWidth="1.7" fill="none" />
    </svg>,
  ],
  [
    'vuejs/core',
    'Vue',
    <svg key="vue" viewBox="0 0 24 24">
      <path fill="#42b883" d="M0 2H5L12 14L19 2H24L12 23Z" />
      <path fill="#35495e" d="M5 2H9L12 7L15 2H19L12 14Z" />
    </svg>,
  ],
];

function SubscriptionStatus({ provider, request }) {
  const [status, setStatus] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    request(`/subscription/${provider}`, {
      signal: controller.signal,
    })
      .then((response) => response.json())
      .then((data) => {
        if (!controller.signal.aborted) setStatus(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setStatus({ detail: error.message });
      });
    return () => controller.abort();
  }, [provider, attempt, request]);

  if (!status) return <span role="status">Checking login…</span>;
  if (status.ready)
    return (
      <span role="status" className="signed-in">
        Signed in
      </span>
    );
  return (
    <div className="login-hint" role="status">
      <span>{status.detail}</span>
      <button
        onClick={() => {
          setStatus(null);
          setAttempt(attempt + 1);
        }}
      >
        <RefreshCw size={13} /> Check again
      </button>
    </div>
  );
}

export default function Landing({
  value,
  setValue,
  analyze,
  busy,
  help,
  cancel,
  error,
  provider,
  onProviderChange,
  agent,
  connect,
}) {
  return (
    <main className="landing dotted">
      <div className="hero">
        <Blueprint busy={busy} />
        <h1>
          {busy ? 'Mapping your codebase' : 'Visualize your codebase'}
          <span>.</span>
        </h1>
        <p>
          {busy
            ? 'Analyzing components and their dependencies. This may take a minute.'
            : 'Turn any GitHub repository into an interactive architecture diagram.'}
        </p>
        <form
          className="repo-form"
          onSubmit={(e) => {
            e.preventDefault();
            analyze();
          }}
        >
          <Github size={23} />
          <input
            aria-label="GitHub repository URL"
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="https://github.com/owner/repo"
            value={value}
            disabled={busy}
            onChange={(e) => setValue(e.target.value)}
          />
          {agent.origin && !agent.ready ? (
            <button type="button" className="primary" disabled={agent.checking} onClick={connect}>
              {agent.checking ? 'Checking…' : 'Connect agent'} <ArrowRight size={18} />
            </button>
          ) : busy ? (
            <button type="button" onClick={cancel} className="primary">
              <LoaderCircle className="spin" />
              Cancel
            </button>
          ) : (
            <button className="primary">
              Analyze <ArrowRight size={18} />
            </button>
          )}
        </form>
        {error}
        <div className="examples" style={{ visibility: busy ? 'hidden' : 'visible' }}>
          <span>Try an example</span>
          {examples.map(([repo, name, icon]) => (
            <button
              key={repo}
              disabled={busy}
              title={repo}
              onClick={(e) => {
                setValue('https://github.com/' + repo);
                e.currentTarget.closest('.hero').querySelector('input').focus();
              }}
            >
              {icon}
              {name}
            </button>
          ))}
        </div>
        <div className="provider">
          <label htmlFor="provider">AI provider</label>
          <select
            id="provider"
            value={provider}
            disabled={busy}
            onChange={(event) => onProviderChange(event.target.value)}
          >
            {!agent.origin && <option value="anthropic">Anthropic API key</option>}
            <option value="codex">ChatGPT via Codex</option>
            <option value="claude-code">Claude via Claude Code</option>
          </select>
          {agent.ready && provider !== 'anthropic' && (
            <SubscriptionStatus key={provider} provider={provider} request={agent.request} />
          )}
        </div>
      </div>
      <button className="help" onClick={help}>
        <CircleHelp size={16} />
        How it works
      </button>
    </main>
  );
}
