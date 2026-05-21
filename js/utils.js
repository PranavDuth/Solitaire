
export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}


export function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}


export function formatTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function clamp(val, min, max) {
  return Math.min(Math.max(val, min), max);
}


export function isOppositeColor(colorA, colorB) {
  return (colorA === 'red') !== (colorB === 'red');
}


export function rankValue(rank) {
  const faceMap = { A: 1, J: 11, Q: 12, K: 13 };
  return faceMap[rank] ?? parseInt(rank, 10);
}


export function canStackOnTableau(cardA, cardB) {
  if (!cardA || !cardB) return false;
  return (
    isOppositeColor(cardA.color, cardB.color) &&
    rankValue(cardA.rank) === rankValue(cardB.rank) + 1
  );
}


export function canStackOnFoundation(cardA, cardB) {
  if (!cardB) return false;
  if (!cardA) return rankValue(cardB.rank) === 1; // empty pile needs an Ace
  return cardA.suit === cardB.suit && rankValue(cardA.rank) + 1 === rankValue(cardB.rank);
}


export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

// standard debounce — delays fn until after `delay` ms of silence
export function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}


export function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// hearts and diamonds are red; spades and clubs are black
export function suitColor(suit) {
  return (suit === '♥' || suit === '♦') ? 'red' : 'black';
}

export function allRanks() {
  return ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
}

export function allSuits() {
  return ['♠', '♥', '♦', '♣'];
}


export function buildDeck() {
  const deck = [];
  for (const suit of allSuits()) {
    for (const rank of allRanks()) {
      deck.push({
        id:     uid('card'),
        rank,
        suit,
        color:  suitColor(suit),
        faceUp: false,
      });
    }
  }
  return deck;
}


export function timeBonus(seconds) {
  if (seconds <= 30) return 700;
  const penalty = Math.floor((seconds - 30) / 10) * 50;
  return Math.max(0, 700 - penalty);
}


export function last(arr) {
  return arr[arr.length - 1];
}

export function isEmpty(arr) {
  return !arr || arr.length === 0;
}