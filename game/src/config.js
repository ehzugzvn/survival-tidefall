// Tidefall — Survive the Ember Marsh. One job: every number the game balances on.
export const CFG = {
  canvasW: 1280,
  canvasH: 800,
  tile: 48,
  worldW: 48 * 50, // 2400
  worldH: 48 * 38, // 1824
  dayLength: 150, // seconds of daylight
  nightLength: 90, // seconds of night
  tidePeriod: 120, // seconds for one full tide cycle
  walkSpeed: 215,
  wadeSpeed: 112,
  gatherRange: 84,
  attackRange: 92,
  swingTime: 0.42, // seconds per gather/attack swing
  maxHp: 100,
  maxHunger: 100,
  hungerDrain: 0.26, // hunger per second
  starveDps: 2.5, // health lost per second at 0 hunger
  deepWaterDps: 3, // health lost per second in deep water
  heronDps: 12, // damage per heron peck
  heronHp: 30,
  spearDmg: 15,
  handDmg: 5,
  torchDeterRadius: 175, // herons keep this far from a lit torch
  fireHeal: 1.2, // hp per second near the shelter brazier
  winDay: 3, // survive to the start of day 3 to win
  playerRadius: 20,
};

// Elevation bands: 0 channel (always water), 1 mudflat (floods mid-tide),
// 2 reed bank (floods only at high tide), 3 high ground (never floods).
export const ELEV = { CHANNEL: 0, MUD: 1, BANK: 2, HIGH: 3 };

export const PALETTE = {
  mud: '#6d5638',
  mudDark: '#5d4a30',
  mudLight: '#7d6544',
  bank: '#46582f',
  bankDark: '#3a4a28',
  high: '#5a6b3a',
  channel: '#123c48',
  water: '#1d6a72',
  waterDeep: '#15525c',
  reed: '#3f6b2f',
  reedTip: '#ffb020',
  rock: '#7d7a72',
  wood: '#8a6b46',
  amber: '#ffb020',
  amberDark: '#d98a00',
  night: 'rgba(7, 11, 38, 0.58)',
  hudPanel: 'rgba(16, 22, 18, 0.78)',
  hudBorder: '#ffb020',
};
