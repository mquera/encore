// Virtual gifts fans can send. Value is in coins; bigger gifts get a bigger animation.

export interface Gift {
  id: string;
  name: string;
  icon: string; // inline SVG markup
  value: number;
  tier: 1 | 2 | 3;
}

const svg = (body: string, color: string) =>
  `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" fill="${color}">${body}</svg>`;

export const GIFTS: Gift[] = [
  {
    id: "rose",
    name: "Rosa",
    value: 1,
    tier: 1,
    icon: svg(
      `<path d="M24 6c-5 0-9 4-9 9 0 4 3 7 6 8v19h6V23c3-1 6-4 6-8 0-5-4-9-9-9z"/><path fill="#2e9d5b" d="M21 30c-5 0-8-3-9-6 4 0 8 2 9 6zm6 4c5 0 8-3 9-6-4 0-8 2-9 6z"/>`,
      "#ff4d6d",
    ),
  },
  {
    id: "heart",
    name: "Cor",
    value: 5,
    tier: 1,
    icon: svg(`<path d="M24 42 8 26a9 9 0 0 1 16-11 9 9 0 0 1 16 11z"/>`, "#ff2e63"),
  },
  {
    id: "coffee",
    name: "Cafè",
    value: 10,
    tier: 1,
    icon: svg(
      `<path d="M8 16h26v10a12 12 0 0 1-24 0zM34 19h3a5 5 0 0 1 0 10h-3v-3h3a2 2 0 0 0 0-4h-3z"/><rect x="6" y="38" width="30" height="3" rx="1.5"/>`,
      "#c08552",
    ),
  },
  {
    id: "star",
    name: "Estrella",
    value: 50,
    tier: 2,
    icon: svg(`<path d="m24 4 6 13 14 2-10 10 2 14-12-7-12 7 2-14L4 19l14-2z"/>`, "#ffd23f"),
  },
  {
    id: "crown",
    name: "Corona",
    value: 100,
    tier: 2,
    icon: svg(`<path d="M6 36 4 14l11 9 9-15 9 15 11-9-2 22z"/><rect x="6" y="38" width="36" height="5" rx="2"/>`, "#f9c80e"),
  },
  {
    id: "diamond",
    name: "Diamant",
    value: 300,
    tier: 2,
    icon: svg(`<path d="M12 6h24l8 12-20 24L4 18z"/><path fill="#fff" fill-opacity=".35" d="M12 6l6 12h12l6-12z"/>`, "#4cc9f0"),
  },
  {
    id: "rocket",
    name: "Coet",
    value: 1000,
    tier: 3,
    icon: svg(
      `<path d="M24 2c8 6 11 15 9 26l-9 6-9-6C13 17 16 8 24 2z"/><circle cx="24" cy="17" r="4" fill="#fff"/><path fill="#ff7b00" d="M18 36h12l-6 10z"/>`,
      "#b5179e",
    ),
  },
  {
    id: "universe",
    name: "Univers",
    value: 5000,
    tier: 3,
    icon: svg(
      `<circle cx="24" cy="24" r="12"/><ellipse cx="24" cy="24" rx="22" ry="7" fill="none" stroke="#f72585" stroke-width="3"/><circle cx="9" cy="9" r="2" fill="#fff"/><circle cx="40" cy="38" r="1.5" fill="#fff"/>`,
      "#7209b7",
    ),
  },
];

export function giftById(id: string): Gift {
  return GIFTS.find((g) => g.id === id) ?? GIFTS[0];
}

/** Weighted pick: cheap gifts are common, big ones are rare. */
export function randomGift(): Gift {
  const weights = GIFTS.map((g) => 1 / Math.sqrt(g.value));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < GIFTS.length; i++) {
    r -= weights[i];
    if (r <= 0) return GIFTS[i];
  }
  return GIFTS[0];
}
