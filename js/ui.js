import { startDrag }          from './dragdrop.js';
import { formatTime, last, isEmpty } from './utils.js';


const stockPileEl   = document.getElementById('stockPile');
const wastePileEl   = document.getElementById('wastePile');
const foundationEls = [0,1,2,3].map(i  => document.getElementById(`foundation-${i}`));
const tableauEls    = [0,1,2,3,4,5,6].map(i => document.getElementById(`tableau-${i}`));
const scoreEl       = document.getElementById('scoreDisplay');
const movesEl       = document.getElementById('movesDisplay');
const timerEl       = document.getElementById('timerDisplay');
const winOverlay    = document.getElementById('winOverlay');
const winScoreEl    = document.getElementById('winScore');
const winMovesEl    = document.getElementById('winMoves');
const winTimeEl     = document.getElementById('winTime');
const winConfettiEl = document.getElementById('winConfetti');
const toastEl       = document.getElementById('toast');
const undoBtn       = document.getElementById('btnUndo');
const particleField = document.getElementById('particleField');


let _onCardClick   = null;
let _onStockClick  = null;
let _onDropAttempt = null;
let _toastTimer    = null;

export function registerHandlers({ onCardClick, onStockClick, onDropAttempt }) {
  _onCardClick   = onCardClick;
  _onStockClick  = onStockClick;
  _onDropAttempt = onDropAttempt;
}


export function spawnParticles() {
  if (!particleField) return;
  const count = 18;

  for (let i = 0; i < count; i++) {
    const p    = document.createElement('div');
    p.className = 'particle';
    const size  = Math.random() * 3 + 1;
    p.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${Math.random() * 100}%;
      bottom: ${Math.random() * 30}%;
      --dur: ${5 + Math.random() * 8}s;
      --delay: ${Math.random() * 10}s;
    `;
    particleField.appendChild(p);
  }
}



export function updateScore(score) {
  scoreEl.textContent = score;
  flashStat(scoreEl.parentElement);
}

export function updateMoves(moves) {
  movesEl.textContent = moves;
  flashStat(movesEl.parentElement);
}

export function updateTimer(seconds) {
  timerEl.textContent = formatTime(seconds);
}

export function setUndoEnabled(enabled) {
  undoBtn.disabled = !enabled;
}


function flashStat(pillEl) {
  if (!pillEl) return;
  pillEl.classList.remove('updated');
  void pillEl.offsetWidth; 
  pillEl.classList.add('updated');
  setTimeout(() => pillEl.classList.remove('updated'), 500);
}


export function showScoreBurst(points, x, y) {
  const el = document.createElement('div');
  el.className   = 'score-burst';
  el.textContent = `+${points}`;
  el.style.left  = `${x}px`;
  el.style.top   = `${y}px`;
  document.body.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}


export function showToast(message, duration = 2000) {
  clearTimeout(_toastTimer);
  toastEl.textContent = message;
  toastEl.classList.add('show');
  _toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
}



export function createCardEl(card, sourceInfo) {
  const el = document.createElement('div');
  el.className     = `card ${card.faceUp ? 'face-up' : 'face-down'} ${card.faceUp ? card.color : ''}`;
  el.dataset.cardId = card.id;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', card.faceUp ? `${card.rank} of ${card.suit}` : 'Face-down card');
  el.setAttribute('tabindex', card.faceUp ? '0' : '-1');

  if (card.faceUp) {
    el.innerHTML = `
      <div class="card-inner">
        <div class="card-corner top-left">
          <span class="card-rank">${card.rank}</span>
          <span class="card-suit-small">${card.suit}</span>
        </div>
        <div class="card-center">${card.suit}</div>
        <div class="card-corner bottom-right">
          <span class="card-rank">${card.rank}</span>
          <span class="card-suit-small">${card.suit}</span>
        </div>
      </div>`;

    el.addEventListener('click', e => {
      e.stopPropagation();
      _onCardClick && _onCardClick(card, sourceInfo, el);
    });

    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        _onCardClick && _onCardClick(card, sourceInfo, el);
      }
    });

    el.addEventListener('pointerdown', e => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const { cards, cardEls } = getCardStack(el, sourceInfo);
      if (cards.length === 0) return;
      startDrag(e, el, cards, cardEls, sourceInfo);
    });
  }

  return el;
}


function getCardStack(cardEl, sourceInfo) {
  if (sourceInfo.type !== 'tableau') {
    return { cards: [sourceInfo.card], cardEls: [cardEl] };
  }

  const colEl = tableauEls[sourceInfo.col];
  if (!colEl) return { cards: [], cardEls: [] };

  const allCardEls = Array.from(colEl.querySelectorAll('.card'));
  const startIdx   = allCardEls.indexOf(cardEl);
  if (startIdx < 0) return { cards: [], cardEls: [] };

  const cardEls = allCardEls.slice(startIdx);
  const cards   = cardEls.map(el => el._cardData).filter(Boolean);
  return { cards, cardEls };
}



export function renderBoard(state) {
  renderStock(state.stock, state.waste);
  renderWaste(state.waste);
  renderFoundations(state.foundations);
  renderTableau(state.tableau);
}

export function renderStock(stock) {
  stockPileEl.querySelectorAll('.card').forEach(el => el.remove());

  if (stock.length > 0) {

    const dummy = document.createElement('div');
    dummy.className = 'card face-down';
    dummy.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;';
    stockPileEl.appendChild(dummy);
    stockPileEl.classList.remove('is-empty');
  } else {
    stockPileEl.classList.add('is-empty');
  }

  const placeholder = stockPileEl.querySelector('.pile-placeholder');
  if (placeholder) placeholder.style.display = stock.length === 0 ? 'flex' : 'none';
}

export function renderWaste(waste) {
  wastePileEl.querySelectorAll('.card').forEach(el => el.remove());

  if (isEmpty(waste)) {
    const ph = wastePileEl.querySelector('.pile-placeholder');
    if (ph) ph.style.display = 'flex';
    return;
  }

  const ph = wastePileEl.querySelector('.pile-placeholder');
  if (ph) ph.style.display = 'none';


  const showCount = Math.min(3, waste.length);
  const startIdx  = waste.length - showCount;

  for (let i = 0; i < showCount; i++) {
    const card  = waste[startIdx + i];
    const isTop = i === showCount - 1;
    const src   = { type: 'waste', card, isTop };
    const el    = createCardEl({ ...card, faceUp: true }, src);
    el._cardData = card;

    el.style.cssText = `
      position: absolute;
      top: 0;
      left: ${i * 18}px;
      z-index: ${i + 1};
      pointer-events: ${isTop ? 'auto' : 'none'};
    `;

    if (!isTop) {
      el.style.filter = 'brightness(0.7)';
      el.style.cursor = 'default';
    }

    wastePileEl.appendChild(el);
  }
}

export function renderFoundations(foundations) {
  foundations.forEach((pile, idx) => {
    const el          = foundationEls[idx];
    const placeholder = el.querySelector('.pile-placeholder');
    el.querySelectorAll('.card').forEach(c => c.remove());

    if (isEmpty(pile)) {
      if (placeholder) placeholder.style.display = 'flex';
      el.classList.remove('complete');
      return;
    }

    if (placeholder) placeholder.style.display = 'none';

    const card   = last(pile);
    const src    = { type: 'foundation', foundationIndex: idx, card };
    const cardEl = createCardEl({ ...card, faceUp: true }, src);
    cardEl._cardData = card;
    cardEl.style.cssText = 'position:absolute;top:0;left:0;z-index:1;pointer-events:auto;';
    el.appendChild(cardEl);


    if (card.rank === 'K') el.classList.add('complete');
  });
}

export function renderTableau(tableau) {
  tableau.forEach((col, colIdx) => {
    const colEl = tableauEls[colIdx];
    colEl.querySelectorAll('.card').forEach(c => c.remove());
    if (isEmpty(col)) return;

    const hiddenOffset  = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--tableau-offset-hidden')
    ) || 18;
    const visibleOffset = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--tableau-offset-visible')
    ) || 28;

    let topPx = 0;

    col.forEach((card, cardIdx) => {
      const src    = { type: 'tableau', col: colIdx, index: cardIdx, card };
      const cardEl = createCardEl(card, src);
      cardEl._cardData = card;

      cardEl.style.cssText = `
        position: absolute;
        top: ${topPx}px;
        left: 0;
        z-index: ${cardIdx + 1};
        width: 100%;
      `;

      colEl.appendChild(cardEl);
      topPx += card.faceUp ? visibleOffset : hiddenOffset;
    });


    const cardH = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--card-h')
    ) || 124;
    colEl.style.minHeight = `${topPx + cardH}px`;
  });


  tableauEls.forEach(colEl => {
    colEl.addEventListener('pointerup', () => {}, { passive: true });
  });
}



export function animateFlip(cardEl) {
  if (!cardEl) return;
  cardEl.classList.add('flipping');
  cardEl.addEventListener('animationend', () => cardEl.classList.remove('flipping'), { once: true });
}

export function animateDeal(cardEl, delay = 0) {
  if (!cardEl) return;
  cardEl.style.setProperty('--deal-delay', `${delay}s`);
  cardEl.classList.add('dealing');
  cardEl.addEventListener('animationend', () => {
    cardEl.classList.remove('dealing');
    cardEl.style.removeProperty('--deal-delay');
  }, { once: true });
}

export function animateInvalid(el) {
  if (!el) return;
  el.classList.remove('invalid-drop');
  void el.offsetWidth;
  el.classList.add('invalid-drop');
  el.addEventListener('animationend', () => el.classList.remove('invalid-drop'), { once: true });
}

export function animateDropSuccess(pileEl) {
  if (!pileEl) return;
  pileEl.classList.remove('drop-success');
  void pileEl.offsetWidth;
  pileEl.classList.add('drop-success');
  pileEl.addEventListener('animationend', () => pileEl.classList.remove('drop-success'), { once: true });
}

export function animateStockRecycle() {
  stockPileEl.classList.add('recycling');
  stockPileEl.addEventListener('animationend', () => {
    stockPileEl.classList.remove('recycling');
  }, { once: true });
}



export function showWinScreen(score, moves, seconds) {
  winScoreEl.textContent = score;
  winMovesEl.textContent = moves;
  winTimeEl.textContent  = formatTime(seconds);
  spawnConfetti();
  winOverlay.removeAttribute('hidden');
}

export function hideWinScreen() {
  winOverlay.hidden       = true;
  winConfettiEl.innerHTML = '';
}

function spawnConfetti() {
  winConfettiEl.innerHTML = '';
  const colors = ['#f0c060','#c0394a','#1db87a','#6080f0','#e06090','#ffffff'];
  const count  = 48;

  for (let i = 0; i < count; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    const w = 6 + Math.random() * 8;
    const h = w * (1 + Math.random());
    piece.style.cssText = `
      --x: ${5 + Math.random() * 90}%;
      --w: ${w}px;
      --h: ${h}px;
      --color: ${colors[Math.floor(Math.random() * colors.length)]};
      --dur: ${1 + Math.random() * 1.5}s;
      --delay: ${Math.random() * 0.8}s;
      --rot: ${180 + Math.random() * 360}deg;
    `;
    winConfettiEl.appendChild(piece);
  }
}


export { stockPileEl, wastePileEl, foundationEls, tableauEls };