

let dragState = null; 

export function initDragDrop({ onDrop, onCancel }) {
  document.addEventListener('pointermove',   onPointerMove,   { passive: false });
  document.addEventListener('pointerup',     onPointerUp);
  document.addEventListener('pointercancel', onPointerCancel);


  window._ddHandlers = { onDrop, onCancel };
}


export function startDrag(e, cardEl, cards, cardEls, sourceInfo) {
  if (dragState) return; // already dragging something

  e.preventDefault();
  cardEl.setPointerCapture(e.pointerId);

  const rect  = cardEl.getBoundingClientRect();
  const grabX = e.clientX - rect.left;
  const grabY = e.clientY - rect.top;


  const ghost = document.createElement('div');
  ghost.className = 'drag-ghost';
  ghost.style.cssText = `
    position: fixed;
    top: 0; left: 0;
    pointer-events: none;
    z-index: 9999;
    transform: translate(${e.clientX - grabX}px, ${e.clientY - grabY}px);
  `;

  const cardW  = cardEl.offsetWidth;
  const cardH  = cardEl.offsetHeight;
  const offset = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--tableau-offset-visible')
  ) || 28;


  cardEls.forEach((el, idx) => {
    const clone = el.cloneNode(true);
    clone.style.cssText = `
      position: absolute;
      top: ${idx * offset}px;
      left: 0;
      width: ${cardW}px;
      height: ${cardH}px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.6);
      transform: rotate(1.5deg) scale(1.04);
      pointer-events: none;
    `;
    ghost.appendChild(clone);
  });

  document.body.appendChild(ghost);


  cardEls.forEach(el => {
    el.style.opacity       = '0.15';
    el.style.pointerEvents = 'none';
  });

  dragState = {
    ghost,
    cards,
    cardEls,
    sourceInfo,
    grabX,
    grabY,
    pointerId: e.pointerId,
    active: true,
  };

  document.body.style.cursor = 'grabbing';
}

function onPointerMove(e) {
  if (!dragState?.active) return;
  e.preventDefault();

  const { ghost, grabX, grabY } = dragState;
  ghost.style.transform = `translate(${e.clientX - grabX}px, ${e.clientY - grabY}px)`;


  ghost.style.pointerEvents = 'none';
  const elementBelow = document.elementFromPoint(e.clientX, e.clientY);

  clearDropHighlights();
  const target = findDropTarget(elementBelow);
  if (target) target.classList.add('drag-over');
}

function onPointerUp(e) {
  if (!dragState?.active) return;

  const { ghost, cards, cardEls, sourceInfo } = dragState;

  ghost.style.pointerEvents = 'none';
  const elementBelow = document.elementFromPoint(e.clientX, e.clientY);

  clearDropHighlights();
  const dropTarget = findDropTarget(elementBelow);

  let dropped = false;
  if (dropTarget) {
    dropped = window._ddHandlers.onDrop(cards, sourceInfo, dropTarget);
  }

  if (!dropped) {

    cardEls.forEach(el => {
      el.style.opacity       = '';
      el.style.pointerEvents = '';
    });
    window._ddHandlers.onCancel();
  }

  cleanupDrag();
}

function onPointerCancel() {
  if (!dragState) return;
  dragState.cardEls.forEach(el => {
    el.style.opacity       = '';
    el.style.pointerEvents = '';
  });
  window._ddHandlers.onCancel();
  cleanupDrag();
}

function cleanupDrag() {
  if (!dragState) return;
  if (dragState.ghost?.parentNode) {
    dragState.ghost.parentNode.removeChild(dragState.ghost);
  }
  document.body.style.cursor = '';
  dragState = null;
}

function clearDropHighlights() {
  document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
}


function findDropTarget(el) {
  if (!el) return null;
  let node = el;

  while (node && node !== document.body) {
    if (
      node.classList.contains('foundation-pile') ||
      node.classList.contains('waste-pile')      ||
      node.classList.contains('tableau-col')     ||
      node.classList.contains('pile')
    ) return node;

 
    if (node.classList.contains('card') && node.parentElement) {
      const parent = node.parentElement;
      if (parent.classList.contains('tableau-col') || parent.classList.contains('foundation-pile')) {
        return parent;
      }
    }

    node = node.parentElement;
  }

  return null;
}

export function isDragging() {
  return dragState !== null && dragState.active;
}