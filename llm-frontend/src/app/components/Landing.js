import { ArrowRight, CircleHelp, Github, LoaderCircle } from 'lucide-react';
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

export default function Landing({ value, setValue, analyze, busy, help, cancel, error }) {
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
          {busy ? (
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
      </div>
      <button className="help" onClick={help}>
        <CircleHelp size={16} />
        How it works
      </button>
    </main>
  );
}
