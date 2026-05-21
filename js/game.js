
import {
  buildDeck, shuffle, deepClone, last, isEmpty,
  canStackOnTableau, canStackOnFoundation, rankValue, timeBonus
} from './utils.js';


function makeInitialState() {
  return {
    stock:       [],   // face-down draw pile
    waste:       [],   // face-up discard pile
    foundations: [[], [], [], []],  // 4 suit piles (♠ ♥ ♦ ♣)
    tableau:     [[], [], [], [], [], [], []],  // 7 columns
    score:       0,
    moves:       0,
    elapsed:     0,    // seconds
    started:     false,
    won:         false,
  };
}

const SCORE = {
  WASTE_TO_TABLEAU:     5,
  WASTE_TO_FOUNDATION: 10,
  TABLEAU_TO_FOUNDATION: 10,
  FLIP_CARD:            5,
  RECYCLE_PENALTY:     -100,
  UNDO_PENALTY:        -15,
};


const MAX_UNDO = 50;
let _history = [];

function saveHistory(state) {
  _history.push(deepClone(state));
  if (_history.length > MAX_UNDO) _history.shift();
}

export function canUndo() {
  return _history.length > 0;
}


let _state = makeInitialState();

export function getState() { return _state; }


export function newGame() {
  _state   = makeInitialState();
  _history = [];

  const deck = shuffle(buildDeck());
  let   ptr  = 0;


  for (let col = 0; col < 7; col++) {
    for (let row = 0; row <= col; row++) {
      const card   = deck[ptr++];
      card.faceUp  = (row === col);
      _state.tableau[col].push(card);
    }
  }


  while (ptr < deck.length) {
    deck[ptr].faceUp = false;
    _state.stock.push(deck[ptr++]);
  }

  return deepClone(_state);
}


export function drawFromStock() {
  saveHistory(_state);

  let recycled    = false;
  let scoreChange = 0;

  if (_state.stock.length === 0) {
    if (_state.waste.length === 0) {
      _history.pop(); // nothing happened
      return null;
    }
    _state.stock   = _state.waste.map(c => ({ ...c, faceUp: false })).reverse();
    _state.waste   = [];
    recycled       = true;
    scoreChange    = SCORE.RECYCLE_PENALTY;
    _state.score   = Math.max(0, _state.score + scoreChange);
  } else {
    const card   = _state.stock.pop();
    card.faceUp  = true;
    _state.waste.push(card);
    scoreChange  = 0;
  }

  _state.started = true;
  _state.moves++;
  return { state: deepClone(_state), recycled, scoreChange };
}


export function moveWasteToFoundation(foundationIdx) {
  const waste = _state.waste;
  if (isEmpty(waste)) return null;

  const card = last(waste);
  const fnd  = _state.foundations[foundationIdx];

  if (!canStackOnFoundation(last(fnd), card)) return null;

  saveHistory(_state);
  _state.waste.pop();
  _state.foundations[foundationIdx].push({ ...card, faceUp: true });
  _state.score += SCORE.WASTE_TO_FOUNDATION;
  _state.moves++;
  _state.started = true;

  const won = checkWin();
  return { state: deepClone(_state), won, scoreChange: SCORE.WASTE_TO_FOUNDATION };
}


export function moveWasteToTableau(colIdx) {
  const waste = _state.waste;
  if (isEmpty(waste)) return null;

  const card = last(waste);
  const col  = _state.tableau[colIdx];
  const top  = last(col);

  const valid = isEmpty(col)
    ? rankValue(card.rank) === 13  
    : canStackOnTableau(top, card);

  if (!valid) return null;

  saveHistory(_state);
  _state.waste.pop();
  _state.tableau[colIdx].push({ ...card, faceUp: true });
  _state.score   += SCORE.WASTE_TO_TABLEAU;
  _state.moves++;
  _state.started  = true;

  return { state: deepClone(_state), won: false, scoreChange: SCORE.WASTE_TO_TABLEAU };
}


export function moveTableauToFoundation(colIdx, foundationIdx) {
  const col = _state.tableau[colIdx];
  if (isEmpty(col)) return null;

  const card = last(col);
  if (!card.faceUp) return null;

  const fnd = _state.foundations[foundationIdx];
  if (!canStackOnFoundation(last(fnd), card)) return null;

  saveHistory(_state);
  col.pop();
  _state.foundations[foundationIdx].push({ ...card, faceUp: true });

  let scoreChange = SCORE.TABLEAU_TO_FOUNDATION;

  if (!isEmpty(col) && !last(col).faceUp) {
    last(col).faceUp = true;
    scoreChange      += SCORE.FLIP_CARD;
  }

  _state.score   += scoreChange;
  _state.moves++;
  _state.started  = true;

  const won = checkWin();
  return { state: deepClone(_state), won, scoreChange, flipped: col.length > 0 };
}


export function moveTableauToTableau(srcColIdx, dstColIdx, count = 1) {
  if (srcColIdx === dstColIdx) return null;

  const src   = _state.tableau[srcColIdx];
  const dst   = _state.tableau[dstColIdx];
  if (src.length < count) return null;

  const moving  = src.slice(src.length - count);
  const topCard = moving[0];

  if (!topCard.faceUp) return null;

  const dstTop = last(dst);
  const valid  = isEmpty(dst)
    ? rankValue(topCard.rank) === 13
    : canStackOnTableau(dstTop, topCard);

  if (!valid) return null;

  saveHistory(_state);
  _state.tableau[srcColIdx] = src.slice(0, src.length - count);

 
  let scoreChange = 0;
  const newSrc    = _state.tableau[srcColIdx];
  if (!isEmpty(newSrc) && !last(newSrc).faceUp) {
    last(newSrc).faceUp = true;
    scoreChange         += SCORE.FLIP_CARD;
  }

  moving.forEach(c => { c.faceUp = true; dst.push(c); });
  _state.score   += scoreChange;
  _state.moves++;
  _state.started  = true;

  return { state: deepClone(_state), won: false, scoreChange, flipped: !isEmpty(newSrc) };
}


export function autoFoundation(card, sourceType, sourceIdx) {
  for (let fi = 0; fi < 4; fi++) {
    const fnd = _state.foundations[fi];
    if (!canStackOnFoundation(last(fnd), card)) continue;

    if (sourceType === 'waste') {
      return moveWasteToFoundation(fi);
    } else if (sourceType === 'tableau') {
      return moveTableauToFoundation(sourceIdx, fi);
    }
  }
  return null;
}

// ─── Undo 
export function undo() {
  if (_history.length === 0) return null;
  _state        = _history.pop();
  _state.score  = Math.max(0, _state.score + SCORE.UNDO_PENALTY);
  return deepClone(_state);
}

// ─── Timer 
export function tickTimer() {
  if (_state.started && !_state.won) {
    _state.elapsed++;
  }
  return _state.elapsed;
}

// ─── Win check 
function checkWin() {
  const allComplete = _state.foundations.every(f => f.length === 13);
  if (allComplete) {
    const bonus    = timeBonus(_state.elapsed);
    _state.score  += bonus;
    _state.won     = true;
  }
  return _state.won;
}


export function findHint() {
  const { waste, foundations, tableau } = _state;


  if (!isEmpty(waste)) {
    const card = last(waste);
    for (let fi = 0; fi < 4; fi++) {
      if (canStackOnFoundation(last(foundations[fi]), card)) {
        return { from: 'waste', to: `foundation ${fi + 1}`, card };
      }
    }
    for (let ci = 0; ci < 7; ci++) {
      const col = tableau[ci];
      const top = last(col);
      const ok  = isEmpty(col)
        ? rankValue(card.rank) === 13
        : canStackOnTableau(top, card);
      if (ok) return { from: 'waste', to: `column ${ci + 1}`, card };
    }
  }


  for (let ci = 0; ci < 7; ci++) {
    const col  = tableau[ci];
    if (isEmpty(col)) continue;
    const card = last(col);
    if (!card.faceUp) continue;
    for (let fi = 0; fi < 4; fi++) {
      if (canStackOnFoundation(last(foundations[fi]), card)) {
        return { from: `column ${ci + 1}`, to: `foundation ${fi + 1}`, card };
      }
    }
  }


  for (let si = 0; si < 7; si++) {
    const src = tableau[si];
    if (isEmpty(src)) continue;


    const firstFaceUp = src.findIndex(c => c.faceUp);
    if (firstFaceUp < 0) continue;

    for (let k = firstFaceUp; k < src.length; k++) {
      const card = src[k];
      for (let di = 0; di < 7; di++) {
        if (di === si) continue;
        const dst = tableau[di];
        const top = last(dst);
        const ok  = isEmpty(dst)
          ? rankValue(card.rank) === 13
          : canStackOnTableau(top, card);
        if (ok) return { from: `column ${si + 1}`, to: `column ${di + 1}`, card };
      }
    }
  }

  return null;
}
