import type {
  DifficultyMode,
  GameMode,
  LanguageMode,
  PowerUpType,
  VehicleCategory,
  VehicleRarity,
} from './types.js';

export interface VehicleDefinition {
  id: string;
  name: string;
  category: VehicleCategory;
  rarity: VehicleRarity;
  price: number;
  defaultColor: string;
  description: string;
  chassisStyle: 'hatch' | 'coupe' | 'muscle' | 'wedge' | 'aero' | 'cyber';
  starterUnlocked?: boolean;
}

export const VEHICLES: VehicleDefinition[] = [
  {
    id: 'starter-spark',
    name: 'Apex Spark',
    category: 'starter',
    rarity: 'common',
    price: 0,
    defaultColor: '#3b82f6',
    description: 'Agile street-tuned starter hatchback with balanced handling.',
    chassisStyle: 'hatch',
    starterUnlocked: true,
  },
  {
    id: 'starter-volt',
    name: 'Volt Runner',
    category: 'starter',
    rarity: 'common',
    price: 0,
    defaultColor: '#f97316',
    description: 'Lightweight rally-inspired compact built for crisp shifts.',
    chassisStyle: 'hatch',
    starterUnlocked: true,
  },
  {
    id: 'starter-drift',
    name: 'Drift Fox',
    category: 'starter',
    rarity: 'common',
    price: 0,
    defaultColor: '#06b6d4',
    description: 'Classic rear-drive tuner with sharp cornering silhouette.',
    chassisStyle: 'coupe',
    starterUnlocked: true,
  },
  {
    id: 'starter-viper',
    name: 'Iron Pony',
    category: 'starter',
    rarity: 'common',
    price: 0,
    defaultColor: '#ef4444',
    description: 'Bold street coupe with twin-vented hood and wide stance.',
    chassisStyle: 'muscle',
    starterUnlocked: true,
  },
  {
    id: 'starter-blaze',
    name: 'Blaze GT',
    category: 'starter',
    rarity: 'common',
    price: 0,
    defaultColor: '#eab308',
    description: 'Track-ready grand tourer with clean aerodynamic lines.',
    chassisStyle: 'wedge',
    starterUnlocked: true,
  },
  {
    id: 'starter-pulse',
    name: 'Pulse EV',
    category: 'starter',
    rarity: 'common',
    price: 0,
    defaultColor: '#10b981',
    description: 'Zero-emission electric sprint machine with instant torque look.',
    chassisStyle: 'aero',
    starterUnlocked: true,
  },
  {
    id: 'sports-spectre',
    name: 'Spectre RS',
    category: 'sports',
    rarity: 'rare',
    price: 450,
    defaultColor: '#0ea5e9',
    description: 'Twin-turbocharged sports coupe engineered for high-RPM sprints.',
    chassisStyle: 'coupe',
  },
  {
    id: 'muscle-titan',
    name: 'Titan V8',
    category: 'muscle',
    rarity: 'rare',
    price: 750,
    defaultColor: '#dc2626',
    description: 'Supercharged American muscle icon with raw straight-line presence.',
    chassisStyle: 'muscle',
  },
  {
    id: 'super-valkyrie',
    name: 'Valkyrie S',
    category: 'supercar',
    rarity: 'epic',
    price: 1400,
    defaultColor: '#f59e0b',
    description: 'Mid-engine carbon supercar with active rear wing profile.',
    chassisStyle: 'wedge',
  },
  {
    id: 'hyper-nova',
    name: 'Nova X1',
    category: 'hypercar',
    rarity: 'epic',
    price: 2600,
    defaultColor: '#8b5cf6',
    description: 'Le Mans-inspired hypercar sculpted for maximum downforce.',
    chassisStyle: 'aero',
  },
  {
    id: 'future-chronos',
    name: 'Chronos Zero',
    category: 'futuristic',
    rarity: 'legendary',
    price: 4000,
    defaultColor: '#22d3ee',
    description: 'Mag-lev plasma prototype from the 2099 Grand Prix circuit.',
    chassisStyle: 'cyber',
  },
];

export const POWERUPS: Array<{
  id: PowerUpType;
  name: string;
  durationMs: number;
  description: string;
}> = [
  { id: 'turbo_boost', name: 'Turbo Boost', durationMs: 4000, description: '+15% bonus score & flame trail for 4s' },
  { id: 'perfect_streak', name: 'Perfect Streak', durationMs: 5000, description: 'Protects combo from next typo for 5s' },
  { id: 'shield', name: 'Shield', durationMs: 6000, description: 'Blocks disruption & preserves rhythm' },
  { id: 'overdrive', name: 'Overdrive', durationMs: 4000, description: '+25% XP & Rush Coin finish bonus' },
  { id: 'lucky_boost', name: 'Lucky Boost', durationMs: 3000, description: 'Grants +15 Rush Coins on race finish' },
  { id: 'combo_multiplier', name: 'Combo x2', durationMs: 6000, description: 'Doubles combo buildup for 6s' },
];

export const GAME_MODES: Array<{ id: GameMode; name: string; description: string }> = [
  { id: 'quick_race', name: 'Quick Race', description: 'Fast 2–5 player standard typing race' },
  { id: 'duel_1v1', name: '1v1 Duel', description: 'Head-to-head 2-player showdown' },
  { id: 'survival', name: 'Survival Elimination', description: 'Multi-round elimination; lowest progress eliminated' },
  { id: 'relay', name: 'Relay Team Race', description: 'Team A vs Team B shared relay race' },
  { id: 'boss_battle', name: 'Typing Boss Battle', description: 'Co-op vs Simulated Cyber Kraken Boss (1000 HP)' },
  { id: 'precision', name: 'Precision Challenge', description: 'Accuracy-weighted scoring (70% accuracy, 30% speed)' },
  { id: 'sprint', name: 'Sprint Race', description: 'Short high-velocity burst paragraphs' },
  { id: 'marathon', name: 'Endurance Marathon', description: 'Long-form endurance typing challenge' },
  { id: 'custom', name: 'Custom Race', description: 'Host configures all room & track rules' },
];

export interface CosmeticItem {
  id: string;
  slot: 'wheelStyle' | 'decalId' | 'stripeStyle' | 'effectId';
  name: string;
  price: number;
}

export const COSMETIC_ITEMS: CosmeticItem[] = [
  { id: 'stock', slot: 'wheelStyle', name: 'Stock Alloy', price: 0 },
  { id: 'chrome-5', slot: 'wheelStyle', name: 'Chrome 5-Spoke', price: 150 },
  { id: 'carbon-turbo', slot: 'wheelStyle', name: 'Carbon Turbofan', price: 320 },
  { id: 'neon-rims', slot: 'wheelStyle', name: 'Neon Rim Glow', price: 500 },

  { id: 'none', slot: 'decalId', name: 'Clean Body', price: 0 },
  { id: 'number-01', slot: 'decalId', name: 'Pro Number 01', price: 120 },
  { id: 'lightning', slot: 'decalId', name: 'Thunderbolt', price: 240 },
  { id: 'cyber-grid', slot: 'decalId', name: 'Cyber Matrix', price: 420 },

  { id: 'none', slot: 'stripeStyle', name: 'No Stripes', price: 0 },
  { id: 'twin-center', slot: 'stripeStyle', name: 'Twin Racing Stripes', price: 100 },
  { id: 'side-blade', slot: 'stripeStyle', name: 'Side Aero Blade', price: 220 },
  { id: 'hood-chevron', slot: 'stripeStyle', name: 'Apex Chevron', price: 360 },

  { id: 'standard', slot: 'effectId', name: 'Standard Exhaust', price: 0 },
  { id: 'blue-flame', slot: 'effectId', name: 'Blue Nitro Flame', price: 250 },
  { id: 'plasma-trail', slot: 'effectId', name: 'Plasma Trail', price: 480 },
  { id: 'starlight', slot: 'effectId', name: 'Hyperdrive Sparks', price: 700 },
];

export interface MapDefinition {
  id: string;
  name: string;
  subtitle: string;
  skyGradient: string;
  roadColor: string;
  accentColor: string;
  ambientEffect: 'neon' | 'dust' | 'snow' | 'grid' | 'waves' | 'leaves' | 'sakura' | 'stars';
}

export const RACING_MAPS: MapDefinition[] = [
  {
    id: 'neon-city',
    name: 'Neon City',
    subtitle: 'Midnight downtown expressway lit by electric billboards',
    skyGradient: 'linear-gradient(180deg, #070b1a 0%, #111b3a 60%, #1e1b4b 100%)',
    roadColor: '#111827',
    accentColor: '#38bdf8',
    ambientEffect: 'neon',
  },
  {
    id: 'desert-highway',
    name: 'Desert Highway',
    subtitle: 'Sun-scorched canyon straightaway at golden dusk',
    skyGradient: 'linear-gradient(180deg, #451a03 0%, #9a3412 55%, #f97316 100%)',
    roadColor: '#292524',
    accentColor: '#fb923c',
    ambientEffect: 'dust',
  },
  {
    id: 'snow-mountain',
    name: 'Snow Mountain',
    subtitle: 'High-altitude alpine pass surrounded by frosted peaks',
    skyGradient: 'linear-gradient(180deg, #0f172a 0%, #1e3a5f 60%, #64748b 100%)',
    roadColor: '#1e293b',
    accentColor: '#bae6fd',
    ambientEffect: 'snow',
  },
  {
    id: 'cyberpunk-district',
    name: 'Cyberpunk District',
    subtitle: 'Holographic megablock viaduct with synthwave lasers',
    skyGradient: 'linear-gradient(180deg, #1a0628 0%, #3b0764 55%, #701a75 100%)',
    roadColor: '#09090b',
    accentColor: '#e879f9',
    ambientEffect: 'grid',
  },
  {
    id: 'ocean-coast',
    name: 'Ocean Coast',
    subtitle: 'Breezy coastal suspension bridge beside crashing surf',
    skyGradient: 'linear-gradient(180deg, #082f49 0%, #0369a1 60%, #38bdf8 100%)',
    roadColor: '#1f2937',
    accentColor: '#22d3ee',
    ambientEffect: 'waves',
  },
  {
    id: 'forest-road',
    name: 'Forest Road',
    subtitle: 'Twilight timberland sprint beneath towering evergreens',
    skyGradient: 'linear-gradient(180deg, #052e16 0%, #14532d 60%, #166534 100%)',
    roadColor: '#1c1917',
    accentColor: '#4ade80',
    ambientEffect: 'leaves',
  },
  {
    id: 'night-tokyo',
    name: 'Night Tokyo',
    subtitle: 'Wangan-inspired bayshore loop with glowing lanterns',
    skyGradient: 'linear-gradient(180deg, #090d16 0%, #1e1b4b 55%, #be123c 100%)',
    roadColor: '#111827',
    accentColor: '#fb7185',
    ambientEffect: 'sakura',
  },
  {
    id: 'space-circuit',
    name: 'Space Circuit',
    subtitle: 'Orbital titanium track suspended above a ringed nebula',
    skyGradient: 'linear-gradient(180deg, #020617 0%, #0f172a 65%, #312e81 100%)',
    roadColor: '#0f172a',
    accentColor: '#a78bfa',
    ambientEffect: 'stars',
  },
];

export const QUICK_CHAT_PRESETS = [
  'Good luck, racers!',
  'Ready to roll!',
  'Nice speed!',
  'So close!',
  'Rematch?',
  'GG!',
];

export const PARAGRAPHS: Record<LanguageMode, Record<DifficultyMode, string[]>> = {
  en: {
    beginner: [
      'The blue car speeds down the open road under bright city lights as drivers focus on every clean keystroke.',
      'Fast fingers win the sprint when you stay calm, watch the road ahead, and keep a steady rhythm.',
      'Start the engine, grip the wheel, and race your friends across the neon highway tonight.',
    ],
    normal: [
      'Precision beats panic on every straightaway. When your hands find a smooth cadence, your car surges past rivals without wasting a single frame.',
      'Across the coastal bridge, headlights cut through the evening mist while five racers battle for the checkered flag in real time.',
      'Every packet travels from your keyboard to the authoritative server, validating your progress and syncing your lane across every screen.',
    ],
    advanced: [
      'Telemetry spikes across the dashboard as twin turbos spool up: maintaining ninety-eight percent accuracy above ninety words per minute triggers pure nitro overdrive.',
      'Underneath the sleek cockpit lies a deterministic state machine, reconciling network latency, heartbeat pings, and live position interpolation.',
    ],
    expert: [
      'Milliseconds separate victory from defeat when navigating complex punctuation, shifting gears through nested clauses, and sustaining relentless velocity at 120+ WPM!',
      'Server-authoritative synchronization guarantees zero client-side tampering: every keystroke delta, combo streak, and finish timestamp is verified before rewards are minted.',
    ],
  },
  vi: {
    beginner: [
      'Chiếc xe xanh lao nhanh trên con đường rộng mở dưới ánh đèn thành phố rực rỡ.',
      'Giữ nhịp gõ đều đặn và bình tĩnh giúp bạn vượt qua mọi đối thủ trên đường đua.',
      'Khởi động động cơ và cùng bạn bè chinh phục đường đua tốc độ ngay hôm nay.',
    ],
    normal: [
      'Sự chính xác luôn quan trọng hơn sự vội vàng. Khi đôi tay bắt được nhịp điệu ổn định, chiếc xe của bạn sẽ bứt phá mạnh mẽ qua từng đoạn đường.',
      'Trên cây cầu ven biển lộng gió, năm tay đua cùng nhau tranh tài quyết liệt để giành lấy vị trí dẫn đầu trong từng giây đồng hồ.',
      'Mỗi phím bấm chuẩn xác sẽ truyền tín hiệu trực tiếp lên máy chủ, đồng bộ tốc độ và vị trí của bạn trên mọi màn hình.',
    ],
    advanced: [
      'Hệ thống đồng bộ thời gian thực qua WebSocket giúp cập nhật vị trí của từng tay đua chính xác đến từng mili giây mà không bị gián đoạn.',
      'Duy trì độ chính xác cao và chuỗi combo liên tục sẽ kích hoạt hiệu ứng nitro rực lửa trên đường đua đêm đầy ánh sáng.',
    ],
    expert: [
      'Trong các giải đấu đỉnh cao, chỉ một sai sót nhỏ ở dấu câu hay ký tự đặc biệt cũng có thể làm giảm tốc độ và thay đổi thứ hạng chung cuộc!',
      'Máy chủ trung tâm kiểm tra toàn bộ tiến trình, tính toán tốc độ WPM, độ chính xác và phần thưởng một cách minh bạch, chống gian lận tuyệt đối.',
    ],
  },
  bilingual: {
    beginner: [
      'Start the engine now! Khởi động động cơ và giữ nhịp gõ thật đều tay trên đường đua.',
      'Fast fingers win the race. Đôi tay nhanh nhẹn và bình tĩnh sẽ giúp bạn về đích đầu tiên.',
      'Drive through neon city lights. Lái xe xuyên qua ánh đèn thành phố rực rỡ cùng bạn bè.',
    ],
    normal: [
      'Precision beats panic on every track. Sự chính xác luôn chiến thắng sự vội vàng khi bạn giữ vững nhịp độ gõ phím.',
      'Real-time WebSocket sync keeps every lane fair. Kết nối thời gian thực giúp mọi tay đua cạnh tranh công bằng từng giây.',
      'Shift into high gear and focus ahead. Tăng tốc qua từng đoạn đường thẳng và duy trì chuỗi combo ổn định.',
    ],
    advanced: [
      'Telemetry spikes across the dashboard: dữ liệu tốc độ và độ chính xác được máy chủ xác thực liên tục để kích hoạt nitro.',
      'Maintaining ninety-eight percent accuracy triggers nitro overdrive. Giữ độ chính xác cao giúp chiếc xe bứt phá vượt mọi đối thủ.',
    ],
    expert: [
      'Milliseconds separate victory from defeat! Chỉ vài mili giây ngắn ngủi cũng đủ quyết định ngôi vô địch trên bảng xếp hạng chung cuộc.',
      'Server-authoritative validation guarantees fair play: mọi phím bấm, chuỗi combo và thành tích WPM đều được kiểm chứng minh bạch!',
    ],
  },
};

const EN_WORDS = [
  'turbo', 'engine', 'speed', 'drift', 'track', 'neon', 'cyber', 'flash', 'shift', 'clutch',
  'apex', 'brake', 'boost', 'sprint', 'racer', 'road', 'highway', 'bridge', 'street', 'night',
  'light', 'storm', 'thunder', 'rocket', 'spark', 'flame', 'drive', 'wheel', 'power', 'pulse',
  'focus', 'rhythm', 'clean', 'sharp', 'fast', 'steady', 'smooth', 'victory', 'finish', 'leader',
  'server', 'packet', 'signal', 'frame', 'latency', 'socket', 'stream', 'future', 'galaxy', 'ocean',
  'desert', 'forest', 'mountain', 'canyon', 'horizon', 'shadow', 'silver', 'chrome', 'carbon', 'steel',
  'quick', 'brown', 'jump', 'over', 'river', 'cloud', 'wind', 'star', 'orbit', 'pixel',
  'combo', 'streak', 'nitro', 'gear', 'lap', 'sector', 'podium', 'trophy', 'legend', 'arena',
];

const VI_WORDS = [
  'xe', 'đua', 'tốc', 'độ', 'ánh', 'sáng', 'đường', 'phố', 'chiến', 'thắng',
  'kỹ', 'năng', 'chính', 'xác', 'phím', 'động', 'cơ', 'bứt', 'phá', 'gió',
  'biển', 'thành', 'đồng', 'hồ', 'tín', 'hiệu', 'nhịp', 'điệu', 'bình', 'tĩnh',
  'vượt', 'qua', 'khởi', 'hành', 'trình', 'đỉnh', 'cao', 'siêu', 'lửa', 'sấm',
  'bầu', 'trời', 'mặt', 'ngọn', 'núi', 'dòng', 'sông', 'công', 'nghệ', 'máy',
  'chủ', 'nỗ', 'lực', 'kiên', 'trì', 'vững', 'tay', 'lái', 'bánh', 'vạch',
  'đích', 'nhanh', 'mạnh', 'mẽ', 'rực', 'rỡ', 'hào', 'hứng', 'quyết', 'liệt',
  'cạnh', 'tranh', 'công', 'bằng', 'chớp', 'nhoáng', 'huyền', 'thoại', 'mùa', 'xuân',
];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateRandomChunk(
  language: LanguageMode,
  difficulty: DifficultyMode,
  wordCount = 40
): string {
  const words: string[] = [];
  for (let i = 0; i < wordCount; i++) {
    let w: string;
    if (language === 'vi') {
      w = pickRandom(VI_WORDS);
    } else if (language === 'bilingual') {
      w = i % 2 === 0 ? pickRandom(EN_WORDS) : pickRandom(VI_WORDS);
    } else {
      w = pickRandom(EN_WORDS);
    }

    if (i === 0) {
      w = w.charAt(0).toUpperCase() + w.slice(1);
    } else if (difficulty === 'expert' && i % 7 === 0) {
      w = w.charAt(0).toUpperCase() + w.slice(1);
    }

    if ((difficulty === 'advanced' || difficulty === 'expert') && i > 2 && i < wordCount - 2 && i % 6 === 0) {
      const punct = difficulty === 'expert' ? pickRandom([',', ',', ';', ':']) : ',';
      w = `${w}${punct}`;
    }

    if (difficulty === 'expert' && i > 3 && i < wordCount - 2 && i % 11 === 0) {
      words.push(String(10 + Math.floor(Math.random() * 89)));
    }

    words.push(w);
  }
  const endMark = difficulty === 'expert' ? pickRandom(['!', '.', '?']) : '.';
  return `${words.join(' ')}${endMark}`;
}

export function pickParagraph(
  language: LanguageMode,
  difficulty: DifficultyMode,
  gameMode: GameMode = 'quick_race',
  isEndless = false
): string {
  if (isEndless) {
    return `${generateRandomChunk(language, difficulty, 45)} ${generateRandomChunk(language, difficulty, 45)}`;
  }
  const baseCount =
    gameMode === 'sprint'
      ? 11
      : gameMode === 'marathon'
      ? 40
      : difficulty === 'beginner'
      ? 15
      : difficulty === 'normal'
      ? 20
      : difficulty === 'advanced'
      ? 24
      : 28;

  return generateRandomChunk(language, difficulty, baseCount);
}
