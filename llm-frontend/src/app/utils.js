// Copy only the geometry used by Graphviz. Links (including legacy JS URLs),
// style, scripts, foreign elements and event attributes never enter the page.
const tags = new Set('svg g a rect path ellipse circle polygon polyline line text'.split(' '));
const attrs = new Set(
  'viewBox transform x y cx cy rx ry r width height d points x1 x2 y1 y2 text-anchor font-size'.split(
    ' ',
  ),
);
function copyShape(source, directory) {
  const tag = source.localName;
  if (!tags.has(tag)) return null;
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag === 'a' ? 'g' : tag);
  for (const { name, value } of source.attributes) {
    if (attrs.has(name)) element.setAttribute(name, value);
  }
  if (tag === 'text') element.textContent = source.textContent;
  if (tag === 'g') {
    const kind = source.getAttribute('class');
    const title = source.querySelector(':scope > title')?.textContent;
    if (['node', 'edge', 'graph'].includes(kind)) element.classList.add(kind);
    if (kind === 'node' && title) {
      const label = source.querySelector('text')?.textContent || title;
      if (directory && !title.startsWith('folder_')) {
        element.classList.add('static');
      } else {
        element.dataset.name = directory || title.startsWith('file_') ? label : title;
        element.dataset.id = title;
        element.setAttribute('tabindex', '0');
        element.setAttribute('role', 'button');
        element.setAttribute('aria-label', 'Explore ' + element.dataset.name);
      }
    }
    if (kind === 'edge' && title) element.dataset.edge = title;
  }
  for (const child of source.children) {
    const shape = copyShape(child, directory);
    if (shape) element.append(shape);
  }
  return element;
}

export function readDiagram(content, directory = false) {
  const source = new DOMParser().parseFromString(content || '', 'image/svg+xml').documentElement;
  if (source.localName !== 'svg' || !source.querySelector('text'))
    throw new Error('Could not read the diagram. Please try again.');
  if (source.textContent.includes('Error generating architecture:'))
    throw new Error(
      'Could not generate this diagram. Check the repository URL and access permissions.',
    );
  const svg = copyShape(source, directory);
  if (!svg.hasAttribute('viewBox'))
    svg.setAttribute(
      'viewBox',
      `0 0 ${parseFloat(svg.getAttribute('width')) || 800} ${parseFloat(svg.getAttribute('height')) || 400}`,
    );
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('aria-label', 'Architecture diagram');
  return svg;
}
