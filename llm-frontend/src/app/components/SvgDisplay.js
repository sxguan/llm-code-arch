import { useState, useRef, useEffect, useCallback } from 'react';
import { Plus, Minus, Scan, MousePointer2, LoaderCircle, ArrowUpRight } from 'lucide-react';

const maxZoom = 8;
const origin = { x: 0, y: 0, k: 1 };

export default function SvgDisplay({ svg, explore, busy, cancel }) {
  const canvas = useRef(null);
  const drawing = useRef(null);
  const drag = useRef(null);
  const pinch = useRef(0);
  const moved = useRef(false);
  const [camera, move] = useState(origin);
  const [tip, setTip] = useState(null);
  const [selected, select] = useState(null);
  const [panning, pan] = useState(false);
  useEffect(() => {
    const root = svg.cloneNode(true);
    drawing.current.replaceChildren(root);
    // Fit the actual nodes and edges, excluding Graphviz's redundant page title.
    const graph = root.querySelector('.graph');
    if (graph) {
      const box = root.getBBox();
      if (box.width && box.height)
        root.setAttribute(
          'viewBox',
          [box.x - 16, box.y - 16, box.width + 32, box.height + 32].join(' '),
        );
    }
    move(origin);
  }, [svg]);
  const zoom = useCallback((factor, x = 0, y = 0) => {
    setTip(null);
    move((prev) => {
      const k = Math.max(0.3, Math.min(maxZoom, prev.k * factor));
      return { k, x: x + ((prev.x - x) * k) / prev.k, y: y + ((prev.y - y) * k) / prev.k };
    });
  }, []);
  useEffect(() => {
    const el = canvas.current;
    function wheel(e) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoom(
        Math.exp(-e.deltaY * 0.005),
        e.clientX - rect.left - rect.width / 2,
        e.clientY - rect.top - rect.height / 2,
      );
    }
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [zoom]);
  const active = busy === 'module' ? selected?.id : tip?.id;
  useEffect(() => {
    for (const edge of drawing.current.querySelectorAll('[data-edge]')) {
      edge.classList.toggle('lit', !!active && edge.dataset.edge.split('->').includes(active));
    }
    for (const node of drawing.current.querySelectorAll('[data-id]'))
      node.classList.toggle('lit', node.dataset.id === active);
  }, [active, svg]);
  function show(e) {
    const node = e.target.closest('[data-name]');
    if (!node || panning || busy) {
      setTip(null);
      return;
    }
    const rect = node.getBoundingClientRect();
    const bounds = canvas.current.getBoundingClientRect();
    const top = rect.top - bounds.top;
    if (e.pointerType === 'touch') return;
    setTip({
      ...node.dataset,
      x: Math.min(bounds.width - 110, Math.max(110, rect.left + rect.width / 2 - bounds.left)),
      y: top > 52 ? top - 46 : rect.bottom - bounds.top + 10,
    });
  }
  function activate(e) {
    const node = e.target.closest('[data-name]');
    if (!node || busy || (e.type === 'click' && moved.current)) return;
    select({ id: node.dataset.id, name: node.dataset.name });
    setTip(null);
    explore(node.dataset.name);
  }
  function start(e) {
    if (e.button !== 0 || !e.isPrimary) return;
    moved.current = false;
    drag.current = { x: e.clientX, y: e.clientY, camera };
  }
  function shift(e) {
    const d = drag.current;
    if (!d || !e.isPrimary || !e.buttons) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (!moved.current && Math.hypot(dx, dy) < 5) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    moved.current = true;
    pan(true);
    setTip(null);
    move({ ...camera, x: d.camera.x + dx, y: d.camera.y + dy });
  }
  function pinchZoom(e) {
    if (e.touches.length !== 2) {
      pinch.current = 0;
      return;
    }
    drag.current = null;
    moved.current = true;
    pan(true);
    const [a, b] = e.touches;
    const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const box = canvas.current.getBoundingClientRect();
    if (pinch.current)
      zoom(
        distance / pinch.current,
        (a.clientX + b.clientX - box.left - box.right) / 2,
        (a.clientY + b.clientY - box.top - box.bottom) / 2,
      );
    pinch.current = distance;
  }
  function end() {
    pan(false);
    drag.current = null;
  }
  return (
    <div className="map dotted" ref={canvas}>
      <div
        className={`viewport ${panning ? 'dragging' : ''}`}
        onTouchStart={pinchZoom}
        onTouchMove={pinchZoom}
        onTouchEnd={pinchZoom}
        onPointerDown={start}
        onPointerMove={shift}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerLeave={() => {
          if (!panning) end();
          setTip(null);
        }}
        onPointerOver={show}
        onPointerOut={(e) => {
          if (!e.relatedTarget?.closest?.('[data-name]')) setTip(null);
        }}
        onFocus={show}
        onBlur={() => setTip(null)}
        onClick={activate}
        onKeyDown={(e) => {
          if (['Enter', ' '].includes(e.key)) {
            e.preventDefault();
            activate(e);
          }
        }}
      >
        <div
          ref={drawing}
          className="drawing"
          style={{ transform: `translate(${camera.x}px,${camera.y}px) scale(${camera.k})` }}
        />
      </div>
      {tip && !busy && (
        <div className="tip" style={{ left: tip.x, top: tip.y }}>
          Explore <b>{tip.name}</b>
          <ArrowUpRight size={15} />
        </div>
      )}
      {busy === 'module' && (
        <div className="progress" role="status">
          <LoaderCircle className="spin" />
          Exploring {selected?.name}…<button onClick={cancel}>Cancel</button>
        </div>
      )}
      <div className="map-footer">
        {svg.querySelector('[data-name]') ? (
          <span>
            <MousePointer2 size={15} />
            Select a component to explore
          </span>
        ) : (
          <span>Simplified view</span>
        )}
        <div className="tools">
          <button aria-label="Zoom out" disabled={camera.k <= 0.3} onClick={() => zoom(1 / 1.2)}>
            <Minus />
          </button>
          <button title="Reset zoom" onClick={() => move(origin)}>
            {Math.round(camera.k * 100)}%
          </button>
          <button aria-label="Zoom in" disabled={camera.k >= maxZoom} onClick={() => zoom(1.2)}>
            <Plus />
          </button>
          <i />
          <button title="Fit diagram" onClick={() => move(origin)}>
            <Scan />
          </button>
        </div>
      </div>
    </div>
  );
}
