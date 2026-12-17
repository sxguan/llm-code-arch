import { useState } from 'react';
import { Check, Copy, Download, Unplug } from 'lucide-react';

export default function AgentPanel({ agent, close }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const windows = /Windows/i.test(navigator.userAgent);
  const command = `${windows ? 'py -3' : 'python3'} start.py --origin ${agent.origin}`;

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      if (agent.ready) await agent.disconnect();
      else await agent.connect(event.currentTarget.elements.code.value);
      close();
    } catch (e) {
      setError(
        agent.ready
          ? 'Access cleared in this tab. Stop the agent to revoke access on this computer.'
          : e.message,
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="agent-panel" onSubmit={submit}>
      {agent.ready ? (
        <>
          <strong className="signed-in">Connected to this computer</strong>
          <p>
            {agent.origin} can use your local CLI subscription for up to eight hours. Disconnect
            here or stop the agent with Ctrl+C. Running requests may finish.
          </p>
          <button disabled={pending} className="disconnect">
            <Unplug size={16} /> Disconnect
          </button>
        </>
      ) : (
        <>
          <p>
            Run ArchLens on this computer to use your own ChatGPT or Claude plan. Only pair with a
            site you trust.
          </p>
          <section>
            <strong>1. Download and unzip the agent</strong>
            <p>
              Install Python 3.11+, Git and Graphviz. Sign in with <code>codex login</code> or{' '}
              <code>claude auth login</code>.
            </p>
            <a href="/archlens-agent.zip" download>
              <Download size={15} /> Download agent (.zip)
            </a>
          </section>
          <section>
            <strong>2. Start it in your terminal</strong>
            <p>
              Run this in the folder containing start.py. The first run installs dependencies. Keep
              the terminal open.
            </p>
            <div className="command">
              <code>{command}</code>
              <button
                type="button"
                className="icon"
                aria-label={copied ? 'Copied' : 'Copy command'}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(command);
                    setCopied(true);
                  } catch {
                    setError('Select and copy the command above.');
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
              </button>
            </div>
          </section>
          <section>
            <label htmlFor="pair-code">3. Enter the terminal pairing code</label>
            <p>Allow local network access if your browser asks.</p>
            <div className="pair-code">
              <input
                id="pair-code"
                name="code"
                placeholder="One-time code"
                type="password"
                required
                autoComplete="off"
                spellCheck={false}
                disabled={pending}
              />
              <button className="primary" disabled={pending}>
                {pending ? 'Connecting…' : 'Connect'}
              </button>
            </div>
          </section>
        </>
      )}
      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
    </form>
  );
}
