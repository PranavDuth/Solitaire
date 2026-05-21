import * as Game   from './game.js';
import * as UI     from './ui.js';
import { initDragDrop }  from './dragdrop.js';
import { last, isEmpty, canStackOnTableau, canStackOnFoundation, rankValue } from './utils.js';

document.addEventListener('DOMContentLoaded', () => {
  UI.spawnParticles();
  initDragDrop({ onDrop: handleDrop, onCancel: handleDragCancel });

  UI.registerHandlers({
    onCardClick:   handleCardClick,
    onStockClick:  handleStockClick,
    onDropAttempt: handleDrop,
  });

  document.getElementById('btnRestart').addEventListener('click', startNewGame);
  document.getElementById('btnUndo').addEventListener('click', handleUndo);
  document.getElementById('btnPlayAgain').addEventListener('click', () => {
    UI.hideWinScreen();
    startNewGame();
  });

  const stockEl = document.getElementById('stockPile');
  stockEl.addEventListener('click', handleStockClick);
  stockEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleStockClick();
    }
  });

  startNewGame();
  startTimer();
});


function startNewGame() {
  UI.hideWinScreen();
  const state = Game.newGame();
  renderAll(state);

  // stagger the deal animation so cards fly in one after another
  requestAnimationFrame(() => {
    const allCards = document.querySelectorAll('.tableau-col .card');
    allCards.forEach((el, i) => UI.animateDeal(el, i * 0.03));
  });

  UI.updateScore(state.score);
  UI.updateMoves(state.moves);
  UI.updateTimer(state.elapsed);
  UI.setUndoEnabled(false);
}


function startTimer() {
  setInterval(() => {
    const elapsed = Game.tickTimer();
    UI.updateTimer(elapsed);
  }, 1000);
}


function renderAll(state) {
  UI.renderBoard(state);
  UI.updateScore(state.score);
  UI.updateMoves(state.moves);
  UI.setUndoEnabled(Game.canUndo());
}


function handleStockClick() {
  const result = Game.drawFromStock();
  if (!result) {
    UI.showToast('No more cards to draw');
    return;
  }

  if (result.recycled) {
    UI.animateStockRecycle();
    UI.showToast('Waste recycled to stock');
  }

  renderAll(result.state);
}


let _lastClickCard = null;
let _lastClickTime = 0;

function handleCardClick(card, sourceInfo, cardEl) {
  if (!card.faceUp) return;

  const now      = Date.now();
  const isDblClick = (_lastClickCard === card.id) && (now - _lastClickTime < 350);
  _lastClickCard = card.id;
  _lastClickTime = now;

  const state = Game.getState();

  // double-click or touch — try to auto-send the card to a foundation
  if (isDblClick || isTouchDevice()) {
    const result = Game.autoFoundation(
      card,
      sourceInfo.type,
      sourceInfo.col ?? sourceInfo.foundationIndex
    );

    if (result) {
      if (result.won) {
        renderAll(result.state);
        setTimeout(() => UI.showWinScreen(result.state.score, result.state.moves, result.state.elapsed), 400);
      } else {
        renderAll(result.state);
        if (result.scoreChange > 0) scoreBurstAt(cardEl, result.scoreChange);
        UI.animateDropSuccess(document.querySelector('.foundation-pile'));
      }
    }
  }
}


function handleDrop(cards, sourceInfo, targetEl) {
  if (!cards || cards.length === 0) return false;

  const card = cards[0];


  if (targetEl.classList.contains('foundation-pile')) {
    if (cards.length > 1) { UI.animateInvalid(targetEl); return false; }

    const foundationIdx = parseInt(targetEl.dataset.foundation, 10);
    let result = null;

    if (sourceInfo.type === 'waste') {
      result = Game.moveWasteToFoundation(foundationIdx);
    } else if (sourceInfo.type === 'tableau') {
      result = Game.moveTableauToFoundation(sourceInfo.col, foundationIdx);
    }

    if (!result) { UI.animateInvalid(targetEl); return false; }

    renderAll(result.state);
    UI.animateDropSuccess(targetEl);
    if (result.scoreChange > 0) scoreBurstAt(targetEl, result.scoreChange);
    if (result.won) {
      setTimeout(() => UI.showWinScreen(result.state.score, result.state.moves, result.state.elapsed), 600);
    }
    return true;
  }


  if (targetEl.classList.contains('tableau-col')) {
    const dstColIdx = parseInt(targetEl.dataset.column, 10);
    let result = null;

    if (sourceInfo.type === 'waste') {
      result = Game.moveWasteToTableau(dstColIdx);
    } else if (sourceInfo.type === 'tableau') {
      result = Game.moveTableauToTableau(sourceInfo.col, dstColIdx, cards.length);
    }

    if (!result) { UI.animateInvalid(targetEl); return false; }

    renderAll(result.state);
    UI.animateDropSuccess(targetEl);
    if (result.scoreChange > 0) scoreBurstAt(targetEl, result.scoreChange);
    return true;
  }

  return false;
}

function handleDragCancel() {
  renderAll(Game.getState());
}


function handleUndo() {
  const state = Game.undo();
  if (!state) {
    UI.showToast('Nothing to undo');
    return;
  }
  renderAll(state);
  UI.showToast('Move undone  −15pts');
}

// show a "+10" style popup above the element that triggered the score change
function scoreBurstAt(el, points) {
  if (!el || !points) return;
  const rect = el.getBoundingClientRect();
  UI.showScoreBurst(points, rect.left + rect.width / 2, rect.top + 20);
}

// touch devices use a tap-to-auto-move interaction instead of double-click
function isTouchDevice() {
  return window.matchMedia('(hover: none) and (pointer: coarse)').matches;
}

// ── keyboard shortcuts ────────────────────────────────────────────────────────
document.addEventListener('keydown', e => {
  // Ctrl/Cmd + Z → undo
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
    e.preventDefault();
    handleUndo();
  }

  // N → new game (without a modifier key)
  if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey) {
    startNewGame();
  }
});