// Crisp flat 2D SVG vector illustrations for all 40 daily-life objects across 5 themes
// Consistent #1F2421 dark-ink outlines and warm pastel fills

const INK = '#1F2421';

const OBJECT_SVG_BODIES: Record<string, string> = {
  // 1. Morning Brew
  'coffee-maker': `
    <rect x="11" y="9" width="26" height="30" rx="4" fill="#E8DFD1" stroke="${INK}" stroke-width="2.2"/>
    <path d="M11 16h26" stroke="${INK}" stroke-width="2.2"/>
    <rect x="15" y="19" width="14" height="14" rx="2.5" fill="#F8F3EB" stroke="${INK}" stroke-width="2"/>
    <path d="M16 26c3-1.5 9-1.5 12 0v6a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 16 32v-6z" fill="#A66B4F" stroke="${INK}" stroke-width="1.8"/>
    <path d="M29 21h3a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-3" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <circle cx="17" cy="12.5" r="1.3" fill="#D97757"/>
    <circle cx="22" cy="12.5" r="1.3" fill="${INK}"/>
  `,
  mug: `
    <path d="M12 18h18v15a5 5 0 0 1-5 5h-8a5 5 0 0 1-5-5V18z" fill="#F2B8A2" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M30 21h4a3.5 3.5 0 0 1 0 7h-4" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M17 13c0-2 2-2.5 2-4M23 13c0-2 2-2.5 2-4" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M15 24h12" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" opacity="0.5"/>
  `,
  donut: `
    <circle cx="24" cy="24" r="14" fill="#F2C894" stroke="${INK}" stroke-width="2.2"/>
    <path d="M11 22c2-7 8-11 13-11 6 0 11 4 13 10-2.5 2-4.5 1-6.5 2.5s-3 2.5-6.5 1.5-5 1-7-0.5-3.5-0.5-6-2.5z" fill="#F2A6B3" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="24" cy="24" r="4.8" fill="#FAF7F2" stroke="${INK}" stroke-width="2.2"/>
    <path d="M18 16l2 1.5M28 15l-1.5 2M32 20l-2 .5" stroke="#FFFDF9" stroke-width="2" stroke-linecap="round"/>
  `,
  croissant: `
    <path d="M10 29c-1-6 4-14 14-14s15 8 14 14c-2 3-5 3-7 1-2 2-4 2-7 2s-5 0-7-2c-2 2-5 2-7-1z" fill="#EBB46E" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M18 17l-2 12M24 15v16M30 17l2 12" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
  `,
  toaster: `
    <path d="M15 16v-5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v5" fill="#E8C28B" stroke="${INK}" stroke-width="2.2"/>
    <path d="M24 16v-4a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v4" fill="#E8C28B" stroke="${INK}" stroke-width="2.2"/>
    <rect x="10" y="16" width="28" height="20" rx="5" fill="#B8D4D8" stroke="${INK}" stroke-width="2.2"/>
    <rect x="38" y="21" width="3" height="5" rx="1" fill="#D97757" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="17" cy="29" r="2" fill="#FFFDF9" stroke="${INK}" stroke-width="1.8"/>
  `,
  spoon: `
    <ellipse cx="24" cy="15" rx="6.5" ry="8.5" fill="#D5DFE2" stroke="${INK}" stroke-width="2.2"/>
    <path d="M24 23.5V40" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M22 12c0-2 1.5-3.5 3-3.5" fill="none" stroke="#FFFDF9" stroke-width="1.8" stroke-linecap="round"/>
  `,
  'milk-carton': `
    <path d="M15 16l4-7h10l4 7v22a2 2 0 0 1-2 2H17a2 2 0 0 1-2-2V16z" fill="#FFFDF9" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M15 16h18M19 9l5 7 5-7" fill="none" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <rect x="15" y="22" width="18" height="10" fill="#A9CCE3" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="24" cy="27" r="2.2" fill="#FFFDF9"/>
  `,
  'alarm-clock': `
    <circle cx="24" cy="26" r="12" fill="#F29E84" stroke="${INK}" stroke-width="2.2"/>
    <circle cx="24" cy="26" r="8.5" fill="#FFFDF9" stroke="${INK}" stroke-width="1.8"/>
    <path d="M13 15l-3-3M35 15l3-3M16 36l-2 4M32 36l2 4" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M12 13a4 4 0 0 1 5.5-1M36 13a4 4 0 0 0-5.5-1" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M24 21v5l3.5 2" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  `,

  // 2. Desk Chaos
  laptop: `
    <rect x="11" y="12" width="26" height="17" rx="2.5" fill="#A9C6DE" stroke="${INK}" stroke-width="2.2"/>
    <rect x="14" y="15" width="20" height="11" rx="1" fill="#FFFDF9" stroke="${INK}" stroke-width="1.6"/>
    <path d="M7 29h34l-3 7H10l-3-7z" fill="#D8E2EA" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M20 33h8" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
  `,
  stapler: `
    <path d="M10 31h28v4H10z" fill="#D8E2EA" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M10 27l24-11 4 6-22 9H10v-4z" fill="#78A6CC" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
  `,
  pencil: `
    <g transform="rotate(-35 24 24)">
      <rect x="20" y="9" width="8" height="23" rx="1" fill="#F4CC70" stroke="${INK}" stroke-width="2.2"/>
      <rect x="20" y="9" width="8" height="5" rx="1" fill="#F2A6B3" stroke="${INK}" stroke-width="2"/>
      <path d="M20 32l4 8 4-8z" fill="#F3DEC0" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M22.7 37l1.3 3 1.3-3z" fill="${INK}"/>
    </g>
  `,
  'sticky-note': `
    <path d="M11 11h26v19l-7 7H11V11z" fill="#F7E38D" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M30 37v-7h7" fill="#E8CE66" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M16 19h15M16 25h11" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
  `,
  earbuds: `
    <rect x="11" y="13" width="26" height="22" rx="8" fill="#FFFDF9" stroke="${INK}" stroke-width="2.2"/>
    <path d="M11 21h26" stroke="${INK}" stroke-width="2"/>
    <circle cx="19" cy="27" r="3" fill="#89B4D4" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="29" cy="27" r="3" fill="#89B4D4" stroke="${INK}" stroke-width="1.8"/>
  `,
  glasses: `
    <circle cx="16" cy="25" r="7" fill="#DCECF7" stroke="${INK}" stroke-width="2.2"/>
    <circle cx="32" cy="25" r="7" fill="#DCECF7" stroke="${INK}" stroke-width="2.2"/>
    <path d="M23 25c0-1.5 2-1.5 2 0" fill="none" stroke="${INK}" stroke-width="2.2"/>
    <path d="M9 24l4-7M39 24l-4-7" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
  `,
  notebook: `
    <rect x="13" y="9" width="23" height="30" rx="2.5" fill="#9DC0DB" stroke="${INK}" stroke-width="2.2"/>
    <rect x="19" y="15" width="12" height="7" rx="1.5" fill="#FFFDF9" stroke="${INK}" stroke-width="1.8"/>
    <path d="M10 14h5M10 20h5M10 26h5M10 32h5" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
  `,
  paperclip: `
    <path d="M19 32V16a6 6 0 0 1 12 0v17a9 9 0 0 1-18 0V18" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M19 32a3.5 3.5 0 0 0 7 0V17" fill="none" stroke="#7BA6C9" stroke-width="1.8" stroke-linecap="round"/>
  `,

  // 3. Commute Bag
  keys: `
    <circle cx="18" cy="18" r="6.5" fill="#F2C864" stroke="${INK}" stroke-width="2.2"/>
    <circle cx="18" cy="18" r="2.2" fill="#FAF7F2" stroke="${INK}" stroke-width="1.8"/>
    <path d="M23 22l12 12M30 29l3-3M33 32l3-3" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
  `,
  phone: `
    <rect x="14" y="8" width="20" height="32" rx="4" fill="#A5C3B6" stroke="${INK}" stroke-width="2.2"/>
    <rect x="17" y="12" width="14" height="22" rx="1.5" fill="#FFFDF9" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="24" cy="36.8" r="1.2" fill="${INK}"/>
  `,
  backpack: `
    <path d="M18 12a6 6 0 0 1 12 0" fill="none" stroke="${INK}" stroke-width="2.2"/>
    <rect x="12" y="13" width="24" height="25" rx="6" fill="#82A898" stroke="${INK}" stroke-width="2.2"/>
    <rect x="16" y="24" width="16" height="10" rx="3" fill="#BBD4C9" stroke="${INK}" stroke-width="2"/>
    <path d="M19 28h10" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
  `,
  umbrella: `
    <path d="M10 23a14 14 0 0 1 28 0c-3-1.5-6-1.5-9 0-3-1.5-7-1.5-10 0-3-1.5-6-1.5-9 0z" fill="#9BC0AF" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M24 9v24a4 4 0 0 1-8 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
  `,
  'transit-card': `
    <rect x="8" y="14" width="32" height="20" rx="3.5" fill="#B3D1C4" stroke="${INK}" stroke-width="2.2"/>
    <rect x="8" y="19" width="32" height="4.5" fill="${INK}"/>
    <rect x="13" y="26.5" width="7" height="4" rx="1" fill="#F2C864" stroke="${INK}" stroke-width="1.5"/>
    <path d="M25 28.5h10" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
  `,
  sunglasses: `
    <path d="M8 20h14l-1.5 9a5.5 5.5 0 0 1-11 0L8 20z" fill="#46534D" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M26 20h14l-1.5 9a5.5 5.5 0 0 1-11 0L26 20z" fill="#46534D" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M22 21h4M12 23l3 4M30 23l3 4" stroke="#FFFDF9" stroke-width="1.8" stroke-linecap="round"/>
  `,
  'water-bottle': `
    <rect x="19" y="8" width="10" height="5" rx="1.5" fill="#6B9080" stroke="${INK}" stroke-width="2"/>
    <path d="M16 17l3-4h10l3 4v19a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V17z" fill="#C7E0D5" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M16 25h16" stroke="${INK}" stroke-width="1.8"/>
  `,
  coin: `
    <circle cx="24" cy="24" r="13" fill="#F2C864" stroke="${INK}" stroke-width="2.2"/>
    <circle cx="24" cy="24" r="9" fill="#F8DC8E" stroke="${INK}" stroke-width="1.8"/>
    <path d="M24 18v12M21 21h5.5M21 27h5.5" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
  `,

  // 4. Kitchen Counter
  apple: `
    <path d="M24 15c-4-3-12-1-12 8 0 8 5 15 10 15 1.5 0 2-.8 2-.8s.5.8 2 .8c5 0 10-7 10-15 0-9-8-11-12-8z" fill="#E97D6B" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M24 15c0-4 2-6 4-7" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M25 11c3-2 7-1 8 2-3 2-6 1-8-2z" fill="#8BB174" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
  `,
  banana: `
    <path d="M12 31c6 5 21 3 26-13 1-3-2-5-4-2-4 10-14 13-20 11-3-1-4 2-2 4z" fill="#F6D76B" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M35 15l2-3" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
  `,
  teacup: `
    <path d="M11 20h20v8a9 9 0 0 1-9 9h-2a9 9 0 0 1-9-9v-8z" fill="#CBE0C8" stroke="${INK}" stroke-width="2.2"/>
    <path d="M31 22h3.5a3 3 0 0 1 0 6H31" fill="none" stroke="${INK}" stroke-width="2.2"/>
    <path d="M9 37h26" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M18 15c0-2 2-2 2-4M24 15c0-2 2-2 2-4" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
  `,
  'frying-pan': `
    <circle cx="20" cy="24" r="11" fill="#636B67" stroke="${INK}" stroke-width="2.2"/>
    <circle cx="20" cy="24" r="7.5" fill="#7D8782" stroke="${INK}" stroke-width="1.8"/>
    <path d="M31 24h10" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>
    <circle cx="20" cy="24" r="3" fill="#F6D76B"/>
  `,
  'salt-shaker': `
    <path d="M17 16a7 7 0 0 1 14 0" fill="#D5DFE2" stroke="${INK}" stroke-width="2.2"/>
    <path d="M16 16h16l2 21H14l2-21z" fill="#FFFDF9" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="22" cy="12.5" r="1" fill="${INK}"/>
    <circle cx="26" cy="12.5" r="1" fill="${INK}"/>
    <path d="M20 26h8" stroke="#E1B559" stroke-width="2" stroke-linecap="round"/>
  `,
  knife: `
    <g transform="rotate(-40 24 24)">
      <path d="M21 9h6v18h-4c-2 0-2-2-2-4V9z" fill="#D8E2E6" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="22" y="27" width="4.5" height="12" rx="2" fill="#A67452" stroke="${INK}" stroke-width="2.2"/>
    </g>
  `,
  lemon: `
    <path d="M11 24c0-7 6-12 13-12s13 5 13 12-6 12-13 12-13-5-13-12z" fill="#F7DF6E" stroke="${INK}" stroke-width="2.2"/>
    <circle cx="10" cy="24" r="2.2" fill="#F7DF6E" stroke="${INK}" stroke-width="2"/>
    <circle cx="38" cy="24" r="2.2" fill="#F7DF6E" stroke="${INK}" stroke-width="2"/>
    <circle cx="20" cy="20" r="1.1" fill="${INK}" opacity="0.45"/>
    <circle cx="26" cy="27" r="1.1" fill="${INK}" opacity="0.45"/>
  `,
  bowl: `
    <path d="M9 21h30c0 10-6 16-15 16S9 31 9 21z" fill="#E8B974" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M17 37h14" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M14 25h20" stroke="#FFFDF9" stroke-width="1.8" stroke-linecap="round" opacity="0.6"/>
  `,

  // 5. Cozy Evening
  book: `
    <path d="M13 11h21v25H13a3 3 0 0 1 0-25z" fill="#9D8DBB" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M13 31h21v5H13a2.5 2.5 0 0 1 0-5z" fill="#FFFDF9" stroke="${INK}" stroke-width="2"/>
    <path d="M19 17h10" stroke="#FFFDF9" stroke-width="2" stroke-linecap="round"/>
  `,
  lamp: `
    <path d="M15 11h18l4 13H11l4-13z" fill="#F4D89A" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M24 24v13M17 37h14" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
  `,
  houseplant: `
    <path d="M15 26h18l-2.5 12h-13L15 26z" fill="#D98B72" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M24 26V14M24 21c-5-1-8-5-7-9 4 0 7 3 7 9zM24 19c5-1 8-5 7-9-4 0-7 3-7 9z" fill="#8BB38D" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  `,
  candle: `
    <rect x="17" y="21" width="14" height="17" rx="2" fill="#FFFDF9" stroke="${INK}" stroke-width="2.2"/>
    <path d="M24 21v-4" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M24 9c3 3.5 3.5 6.5 0 8.5-3.5-2-3-5 0-8.5z" fill="#F4B76A" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
  `,
  headphones: `
    <path d="M12 27v-3a12 12 0 0 1 24 0v3" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="9" y="24" width="6" height="12" rx="3" fill="#A999C7" stroke="${INK}" stroke-width="2.2"/>
    <rect x="33" y="24" width="6" height="12" rx="3" fill="#A999C7" stroke="${INK}" stroke-width="2.2"/>
  `,
  remote: `
    <rect x="17" y="9" width="14" height="30" rx="4" fill="#636B67" stroke="${INK}" stroke-width="2.2"/>
    <circle cx="24" cy="17" r="3.2" fill="#D8D2E5" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="21" cy="25" r="1.4" fill="#FFFDF9"/>
    <circle cx="27" cy="25" r="1.4" fill="#FFFDF9"/>
    <circle cx="21" cy="30" r="1.4" fill="#FFFDF9"/>
    <circle cx="27" cy="30" r="1.4" fill="#FFFDF9"/>
  `,
  pillow: `
    <path d="M11 14c8 2 18 2 26 0-2 7-2 13 0 20-8-2-18-2-26 0 2-7 2-13 0-20z" fill="#C6B8DC" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M17 20c4 1 10 1 14 0" fill="none" stroke="#FFFDF9" stroke-width="1.8" stroke-linecap="round"/>
  `,
  envelope: `
    <rect x="9" y="14" width="30" height="20" rx="3" fill="#FAF0DC" stroke="${INK}" stroke-width="2.2"/>
    <path d="M10 15l14 11 14-11" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="24" cy="25" r="2.6" fill="#D97757" stroke="${INK}" stroke-width="1.6"/>
  `,
};

export function renderObjectSvg(objectKey: string, className = ''): string {
  const body =
    OBJECT_SVG_BODIES[objectKey] ??
    `<circle cx="24" cy="24" r="10" fill="#E8DFD1" stroke="${INK}" stroke-width="2.2"/>`;
  return `<svg class="${className}" viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
}
