import type { GameMode, RoleDefinition, RoleId } from './types.js';

export const ROLE_REGISTRY: Record<RoleId, RoleDefinition> = {
  villager: {
    id: 'villager',
    category: 'core',
    team: 'village',
    aura: 'good',
    nightPriority: 99,
    hasNightAction: false,
    accentColor: '#94a3b8',
    icon: 'users',
    name: { en: 'Villager', vi: 'Dân Làng' },
    shortDescription: {
      en: 'An ordinary townsfolk armed with logic and a vote.',
      vi: 'Người dân bình thường với suy luận và lá phiếu ban ngày.',
    },
    description: {
      en: 'Villagers have no special night power, but their voice and daytime vote are the backbone of the village. Observe speech patterns, track voting alliances, and expose the Werewolves.',
      vi: 'Dân Làng không có kỹ năng ban đêm nhưng lá phiếu và khả năng phân tích ban ngày là vũ khí mạnh nhất để vạch mặt Ma Sói.',
    },
    abilitySummary: {
      en: 'No night ability. Participates in discussion and voting.',
      vi: 'Không có hành động đêm. Thảo luận và bỏ phiếu ban ngày.',
    },
    tips: {
      en: 'Do not stay silent—track who defends whom and question sudden vote swings.',
      vi: 'Đừng im lặng quá lâu; hãy theo dõi ai bảo vệ ai và đặt câu hỏi với những người đổi phiếu bất thường.',
    },
  },
  werewolf: {
    id: 'werewolf',
    category: 'core',
    team: 'werewolf',
    aura: 'evil',
    nightPriority: 40,
    hasNightAction: true,
    accentColor: '#dc2626',
    icon: 'moon-wolf',
    name: { en: 'Werewolf', vi: 'Ma Sói' },
    shortDescription: {
      en: 'Hunts villagers at night and blends in by day.',
      vi: 'Đi săn dân làng vào ban đêm và ẩn mình giữa ban ngày.',
    },
    description: {
      en: 'Each night, Werewolves coordinate privately in pack chat and vote on a victim to eliminate. During the day, they pretend to be innocent Villagers and mislead the town.',
      vi: 'Mỗi đêm, đàn Ma Sói trao đổi bí mật qua kênh Sói và chọn một nạn nhân để tấn công. Ban ngày, Ma Sói phải ngụy trang như dân thường.',
    },
    abilitySummary: {
      en: 'Private night pack chat + night vote to eliminate one non-werewolf player.',
      vi: 'Kênh chat Sói bí mật vào ban đêm + bỏ phiếu cắn một người ngoài phe Sói.',
    },
    tips: {
      en: 'Coordinate fake alibis with your pack, and avoid voting uniformly in suspicious blocks every round.',
      vi: 'Phối hợp lời khai cùng đồng đội Sói và tránh bỏ phiếu giống hệt nhau quá lộ liễu.',
    },
  },
  seer: {
    id: 'seer',
    category: 'core',
    team: 'village',
    aura: 'good',
    nightPriority: 30,
    hasNightAction: true,
    accentColor: '#38bdf8',
    icon: 'eye',
    name: { en: 'Seer', vi: 'Tiên Tri' },
    shortDescription: {
      en: 'Reveals one player’s alignment or true role each night.',
      vi: 'Soi một người chơi mỗi đêm để biết phe hoặc vai trò thật.',
    },
    description: {
      en: 'The village’s primary investigator. Every night, the Seer inspects one living player and privately receives their faction (or exact role, depending on room settings).',
      vi: 'Nhà điều tra chủ lực của phe Dân. Mỗi đêm Tiên Tri chọn soi một người còn sống và nhận kết quả bí mật (phe hoặc vai trò chính xác tùy luật phòng).',
    },
    abilitySummary: {
      en: 'Inspect one living player each night to learn their alignment/role.',
      vi: 'Mỗi đêm soi 1 người còn sống để biết phe/vai trò của họ.',
    },
    tips: {
      en: 'Protect your identity early while leaving subtle clues; reveal only when you have decisive proof or face execution.',
      vi: 'Giữ kín danh tính ở những đêm đầu và chỉ công khai khi có thông tin then chốt hoặc sắp bị treo cổ.',
    },
  },
  witch: {
    id: 'witch',
    category: 'core',
    team: 'village',
    aura: 'good',
    nightPriority: 60,
    hasNightAction: true,
    accentColor: '#a855f7',
    icon: 'flask',
    name: { en: 'Witch', vi: 'Phù Thủy' },
    shortDescription: {
      en: 'Wields one Healing Potion and one Poison Potion per game.',
      vi: 'Sở hữu một Bình Cứu và một Bình Độc duy nhất cả ván.',
    },
    description: {
      en: 'After the pack chooses its target, the Witch may spend their single Healing Potion to save the victim, or use their single Poison Potion to eliminate a suspect (governed by room potion rules).',
      vi: 'Sau khi Sói chọn nạn nhân, Phù Thủy có thể dùng Bình Cứu để giải nguy cho nạn nhân hoặc dùng Bình Độc tiêu diệt một người nghi vấn (mỗi bình 1 lần mỗi ván).',
    },
    abilitySummary: {
      en: '1 Heal Potion + 1 Poison Potion (once per game each).',
      vi: '1 Bình Cứu + 1 Bình Độc (mỗi bình dùng tối đa 1 lần trong ván).',
    },
    tips: {
      en: 'Save your Poison for confident reads—an uncoordinated poison can eliminate a key Village role.',
      vi: 'Hãy giữ Bình Độc cho mục tiêu chắc chắn vì ném độc nhầm có thể giết nhầm vai trò chủ lực phe Dân.',
    },
  },
  hunter: {
    id: 'hunter',
    category: 'core',
    team: 'village',
    aura: 'good',
    nightPriority: 90,
    hasNightAction: false,
    accentColor: '#f59e0b',
    icon: 'crosshair',
    name: { en: 'Hunter', vi: 'Thợ Săn' },
    shortDescription: {
      en: 'Fires a final retaliatory shot upon elimination.',
      vi: 'Có thể kéo theo một người chơi khi bị loại.',
    },
    description: {
      en: 'When the Hunter dies through an eligible cause (night attack, day vote, or configured rules), they immediately take one final shot to eliminate another living player before leaving the game.',
      vi: 'Khi bị loại theo điều kiện phòng (bị Sói cắn, treo cổ ban ngày...), Thợ Săn được quyền bắn hạ ngay lập tức một người chơi còn sống.',
    },
    abilitySummary: {
      en: 'On eligible death, shoots one living player immediately.',
      vi: 'Khi chết hợp lệ, nổ súng tiêu diệt ngay 1 người còn sống.',
    },
    tips: {
      en: 'Keep track of top suspects every day so you never fire blindly if eliminated suddenly.',
      vi: 'Luôn ghi nhớ danh sách nghi phạm hàng đầu để bắn chuẩn xác nếu bất ngờ bị loại.',
    },
  },
  guard: {
    id: 'guard',
    category: 'core',
    team: 'village',
    aura: 'good',
    nightPriority: 20,
    hasNightAction: true,
    accentColor: '#10b981',
    icon: 'shield',
    name: { en: 'Guard', vi: 'Bảo Vệ' },
    shortDescription: {
      en: 'Shields one player from night attacks each night.',
      vi: 'Bảo vệ một người chơi khỏi đòn tấn công ban đêm.',
    },
    description: {
      en: 'Every night, the Guard chooses one living player to shield from Werewolf and Serial Killer attacks. By default, the Guard cannot protect the exact same person two nights in a row.',
      vi: 'Mỗi đêm, Bảo Vệ chọn che chắn cho một người khỏi đòn tấn công của Ma Sói và Sát Nhân. Mặc định không được bảo vệ cùng một người hai đêm liên tiếp.',
    },
    abilitySummary: {
      en: 'Protects one player from lethal night attacks.',
      vi: 'Che chắn 1 người khỏi bị cắn hoặc sát hại vào ban đêm.',
    },
    tips: {
      en: 'Rotate protection between high-value revealed roles and yourself when threatened.',
      vi: 'Luân phiên bảo vệ các vai trò đã lộ diện như Tiên Tri hoặc chính bản thân khi bị nghi ngờ.',
    },
  },
  cupid: {
    id: 'cupid',
    category: 'core',
    team: 'village',
    aura: 'good',
    nightPriority: 10,
    hasNightAction: true,
    firstNightOnly: true,
    accentColor: '#ec4899',
    icon: 'heart',
    name: { en: 'Cupid', vi: 'Thần Tình Yêu' },
    shortDescription: {
      en: 'Links two players into Lovers on Night 1.',
      vi: 'Ghép đôi hai người chơi thành Cặp Đôi vào Đêm 1.',
    },
    description: {
      en: 'On Night 1 only, Cupid links two players as Lovers. If Lover Death Cascade is enabled, when one lover dies the other dies of heartbreak. Cross-team lovers form a special third faction that wins if they are the final two survivors.',
      vi: 'Chỉ trong Đêm 1, Thần Tình Yêu chọn hai người làm Cặp Đôi. Nếu một người chết, người kia cũng chết theo (tùy luật). Nếu hai người khác phe, họ trở thành phe thứ ba thắng khi là 2 người sống sót cuối cùng.',
    },
    abilitySummary: {
      en: 'Night 1: Links two players as Lovers.',
      vi: 'Đêm 1: Liên kết 2 người chơi thành Cặp Đôi.',
    },
    tips: {
      en: 'Pay close attention to defensive voting patterns—your Lovers will protect each other at all costs.',
      vi: 'Quan sát kỹ những người luôn bênh vực nhau một cách bất thường—đó rất có thể là Cặp Đôi bạn đã ghép.',
    },
  },
  elder: {
    id: 'elder',
    category: 'expansion',
    team: 'village',
    aura: 'good',
    nightPriority: 99,
    hasNightAction: false,
    accentColor: '#d97706',
    icon: 'crown',
    name: { en: 'Elder', vi: 'Già Làng' },
    shortDescription: {
      en: 'Survives the first Werewolf night attack.',
      vi: 'Chịu được đòn cắn đầu tiên của Ma Sói.',
    },
    description: {
      en: 'Resilient and wise, the Elder starts with two lives against Werewolf pack attacks (surviving their first night bite). Optional rooms punish the village by disabling special powers if the town mistakenly executes the Elder.',
      vi: 'Già Làng có 2 mạng trước đòn cắn của Ma Sói (sống sót sau lần bị Sói cắn đầu tiên). Nếu phòng bật luật trừng phạt, dân làng sẽ mất kỹ năng đặc biệt nếu tự tay treo cổ Già Làng.',
    },
    abilitySummary: {
      en: 'Passive: Survives first Werewolf night attack.',
      vi: 'Bị động: Sống sót lần bị Ma Sói cắn đầu tiên.',
    },
    tips: {
      en: 'If you survive a silent night without a Guard save, suspect that Werewolves hit you and lost their kill.',
      vi: 'Nếu ban đêm không ai chết mà Bảo Vệ không đỡ trúng ai, có thể Sói vừa cắn nhầm Già Làng.',
    },
  },
  mayor: {
    id: 'mayor',
    category: 'expansion',
    team: 'village',
    aura: 'good',
    nightPriority: 99,
    hasNightAction: false,
    accentColor: '#eab308',
    icon: 'award',
    name: { en: 'Mayor', vi: 'Thị Trưởng' },
    shortDescription: {
      en: 'Publicly revealed village leader whose vote counts twice.',
      vi: 'Người đứng đầu làng công khai với lá phiếu tính gấp đôi.',
    },
    description: {
      en: 'Revealed to the village at Day 1 Dawn, the Mayor’s daytime vote carries a weight of 2 instead of 1, making them a prime target for Werewolves and a decisive anchor in close votes.',
      vi: 'Được công khai danh tính vào Sáng Ngày 1, phiếu bầu ban ngày của Thị Trưởng có giá trị gấp đôi (2 phiếu), giúp định đoạt các pha bỏ phiếu sít sao.',
    },
    abilitySummary: {
      en: 'Day vote counts as 2 votes.',
      vi: 'Lá phiếu ban ngày được tính là 2 phiếu.',
    },
    tips: {
      en: 'Because everyone knows you are Village, Guards should watch over you and you must anchor town consensus.',
      vi: 'Vì cả làng đều biết bạn là phe Dân, hãy dẫn dắt thảo luận và phối hợp cùng Bảo Vệ.',
    },
  },
  jester: {
    id: 'jester',
    category: 'expansion',
    team: 'solo',
    aura: 'good',
    nightPriority: 99,
    hasNightAction: false,
    accentColor: '#f472b6',
    icon: 'smile',
    name: { en: 'Jester', vi: 'Thằng Ngố' },
    shortDescription: {
      en: 'Wins solo immediately if the village executes them by vote.',
      vi: 'Thắng đơn độc ngay lập tức nếu bị làng treo cổ ban ngày.',
    },
    description: {
      en: 'A chaotic trickster belonging to neither Village nor Werewolves. If the Jester tricks the village into eliminating them during Day Voting, the Jester steals an instant solo victory!',
      vi: 'Kẻ gây rối không thuộc phe Dân lẫn phe Sói. Nếu Thằng Ngố lừa được dân làng treo cổ mình vào ban ngày, Thằng Ngố thắng ngay lập tức!',
    },
    abilitySummary: {
      en: 'Wins alone immediately upon being voted out during the Day.',
      vi: 'Thắng đơn độc ngay khi bị treo cổ bởi phiếu bầu ban ngày.',
    },
    tips: {
      en: 'Act suspicious enough to draw votes without looking so obviously like a Jester that players refuse to vote you.',
      vi: 'Hãy tỏ ra đáng nghi vừa đủ để bị nghi là Sói, tránh diễn quá lố khiến cả làng né bỏ phiếu cho bạn.',
    },
  },
  serial_killer: {
    id: 'serial_killer',
    category: 'expansion',
    team: 'solo',
    aura: 'evil',
    nightPriority: 45,
    hasNightAction: true,
    accentColor: '#991b1b',
    icon: 'skull',
    name: { en: 'Serial Killer', vi: 'Sát Nhân Hàng Loạt' },
    shortDescription: {
      en: 'Solo killer who strikes independently every night.',
      vi: 'Phe thứ ba sát hại một người mỗi đêm để sống sót cuối cùng.',
    },
    description: {
      en: 'Working completely alone, the Serial Killer chooses one victim every night (including Werewolves). To win, the Serial Killer must eliminate all Werewolves and reduce the town so none can stop them.',
      vi: 'Hoạt động độc lập hoàn toàn, Sát Nhân chọn hạ sát một người mỗi đêm (kể cả Ma Sói). Mục tiêu là loại hết Sói và trở thành kẻ sống sót cuối cùng.',
    },
    abilitySummary: {
      en: 'Each night, kills one living player independently.',
      vi: 'Mỗi đêm tự tay sát hại 1 người chơi còn sống.',
    },
    tips: {
      en: 'Help thin out Werewolves early while keeping the village paranoid about multiple killers.',
      vi: 'Hãy loại bớt Ma Sói ở đầu trận để tránh bị phe Sói áp đảo khi về cuối ván.',
    },
  },
  white_werewolf: {
    id: 'white_werewolf',
    category: 'expansion',
    team: 'solo',
    aura: 'evil',
    nightPriority: 50,
    hasNightAction: true,
    accentColor: '#e2e8f0',
    icon: 'moon',
    name: { en: 'White Werewolf', vi: 'Sói Trắng' },
    shortDescription: {
      en: 'Hunts with the pack, but seeks to stand alone as last survivor.',
      vi: 'Săn cùng đàn Sói nhưng có thể cắn đồng đội vào đêm chẵn để thắng một mình.',
    },
    description: {
      en: 'Appears as a Werewolf teammate in pack chat and votes with the pack every night, yet on even-numbered nights (Night 2, 4, ...) may secretly strike one fellow Werewolf. Wins only if standing as the sole survivor (or final werewolf over at most one villager).',
      vi: 'Tham gia bàn bạc và cắn người cùng đàn Sói, nhưng vào các đêm chẵn (Đêm 2, 4...) Sói Trắng có thể bí mật sát hại một Sói khác để giành chiến thắng đơn độc.',
    },
    abilitySummary: {
      en: 'Votes with Werewolves; on even nights may also kill a fellow Werewolf.',
      vi: 'Cắn cùng đàn Sói; đêm chẵn có thể cắn thêm 1 đồng đội Sói.',
    },
    tips: {
      en: 'Blend into the pack early, then eliminate strong packmates on even nights once the village weakens.',
      vi: 'Phối hợp với đàn Sói ở những đêm đầu, sau đó khéo léo trừ khử các Sói khác ở đêm chẵn.',
    },
  },
  bodyguard: {
    id: 'bodyguard',
    category: 'expansion',
    team: 'village',
    aura: 'good',
    nightPriority: 22,
    hasNightAction: true,
    accentColor: '#0ea5e9',
    icon: 'shield-alert',
    name: { en: 'Bodyguard', vi: 'Vệ Sĩ' },
    shortDescription: {
      en: 'Takes the fatal blow in place of their protected target.',
      vi: 'Hy sinh thân mình gánh đòn tử thần thay cho người được bảo vệ.',
    },
    description: {
      en: 'Each night, the Bodyguard selects another living player to watch over (no consecutive repeats). If that target is attacked by Werewolves or a Serial Killer, the target survives and the Bodyguard suffers the attack instead.',
      vi: 'Mỗi đêm Vệ Sĩ bảo vệ một người khác (không lặp 2 đêm liên tiếp). Nếu người đó bị Sói hoặc Sát Nhân tấn công, họ sống sót còn Vệ Sĩ chịu đòn thay.',
    },
    abilitySummary: {
      en: 'Protects another player by absorbing lethal night attacks.',
      vi: 'Che chở người khác bằng cách gánh đòn sát hại ban đêm thay họ.',
    },
    tips: {
      en: 'Guarding an exposed Seer or Mayor can save the entire Village win condition.',
      vi: 'Bảo vệ Tiên Tri hoặc Thị Trưởng đã lộ diện sẽ giúp phe Dân đảo ngược tình thế.',
    },
  },
};

export const CORE_ROLES: RoleId[] = [
  'villager',
  'werewolf',
  'seer',
  'witch',
  'hunter',
  'guard',
  'cupid',
];

export const EXPANSION_ROLES: RoleId[] = [
  'elder',
  'mayor',
  'jester',
  'serial_killer',
  'white_werewolf',
  'bodyguard',
];

export const ALL_ROLE_IDS: RoleId[] = [...CORE_ROLES, ...EXPANSION_ROLES];

export const UNIQUE_ROLES = new Set<RoleId>([
  'seer',
  'witch',
  'hunter',
  'guard',
  'cupid',
  'elder',
  'mayor',
  'jester',
  'serial_killer',
  'white_werewolf',
  'bodyguard',
]);

export function buildDefaultComposition(
  playerCount: number,
  mode: GameMode
): Partial<Record<RoleId, number>> {
  const count = Math.max(4, Math.min(20, Math.floor(playerCount)));
  const comp: Partial<Record<RoleId, number>> = {};

  const setRole = (role: RoleId, n: number) => {
    if (n > 0) comp[role] = n;
  };

  if (mode === 'beginner') {
    const wolfCount = count >= 12 ? 3 : count >= 8 ? 2 : 1;
    setRole('werewolf', wolfCount);
    setRole('seer', 1);
    if (count >= 5) setRole('guard', 1);
    if (count >= 7) setRole('hunter', 1);
    if (count >= 9) setRole('witch', 1);
    const used = Object.values(comp).reduce((a, b) => a + (b || 0), 0);
    setRole('villager', Math.max(1, count - used));
    return comp;
  }

  if (mode === 'classic') {
    const wolfCount = count >= 16 ? 4 : count >= 11 ? 3 : count >= 6 ? 2 : 1;
    setRole('werewolf', wolfCount);
    setRole('seer', 1);
    if (count >= 5) setRole('guard', 1);
    if (count >= 6) setRole('witch', 1);
    if (count >= 7) setRole('hunter', 1);
    if (count >= 9) setRole('cupid', 1);
    const used = Object.values(comp).reduce((a, b) => a + (b || 0), 0);
    setRole('villager', Math.max(1, count - used));
    return comp;
  }

  if (mode === 'advanced') {
    const wolfCount = count >= 15 ? 3 : count >= 8 ? 2 : 1;
    setRole('werewolf', wolfCount);
    if (count >= 10) setRole('white_werewolf', 1);
    setRole('seer', 1);
    if (count >= 5) setRole('witch', 1);
    if (count >= 6) setRole('guard', 1);
    if (count >= 7) setRole('hunter', 1);
    if (count >= 8) setRole('mayor', 1);
    if (count >= 9) setRole('elder', 1);
    if (count >= 11) setRole('cupid', 1);
    if (count >= 12) setRole('bodyguard', 1);
    const used = Object.values(comp).reduce((a, b) => a + (b || 0), 0);
    setRole('villager', Math.max(1, count - used));
    return comp;
  }

  if (mode === 'chaos') {
    const wolfCount = count >= 14 ? 3 : count >= 7 ? 2 : 1;
    setRole('werewolf', wolfCount);
    setRole('seer', 1);
    if (count >= 5) setRole('jester', 1);
    if (count >= 6) setRole('witch', 1);
    if (count >= 7) setRole('cupid', 1);
    if (count >= 8) setRole('serial_killer', 1);
    if (count >= 9) setRole('hunter', 1);
    if (count >= 10) setRole('bodyguard', 1);
    if (count >= 12) setRole('white_werewolf', 1);
    if (count >= 13) setRole('mayor', 1);
    const used = Object.values(comp).reduce((a, b) => a + (b || 0), 0);
    setRole('villager', Math.max(1, count - used));
    return comp;
  }

  // custom fallback -> balanced classic
  return buildDefaultComposition(count, 'classic');
}

export function validateRoleComposition(
  composition: Partial<Record<RoleId, number>>,
  playerCount: number
): { ok: boolean; error?: string; totalRoles: number } {
  let totalRoles = 0;
  let evilCount = 0;
  let villageCount = 0;

  for (const [key, rawVal] of Object.entries(composition)) {
    const roleId = key as RoleId;
    const def = ROLE_REGISTRY[roleId];
    if (!def) {
      return { ok: false, error: `Unknown role: ${key}`, totalRoles };
    }
    const count = Math.floor(Number(rawVal || 0));
    if (count < 0) {
      return { ok: false, error: `Negative count for role: ${key}`, totalRoles };
    }
    if (count > 1 && UNIQUE_ROLES.has(roleId)) {
      return {
        ok: false,
        error: `${def.name.en} can appear at most once per game.`,
        totalRoles,
      };
    }
    totalRoles += count;
    if (roleId === 'werewolf' || roleId === 'white_werewolf' || roleId === 'serial_killer') {
      evilCount += count;
    }
    if (def.team === 'village') {
      villageCount += count;
    }
  }

  if (totalRoles !== playerCount) {
    return {
      ok: false,
      error: `Role count (${totalRoles}) must equal active player count (${playerCount}).`,
      totalRoles,
    };
  }
  if (evilCount < 1) {
    return {
      ok: false,
      error: 'Composition must include at least 1 Werewolf or killer role.',
      totalRoles,
    };
  }
  if (villageCount < 1) {
    return {
      ok: false,
      error: 'Composition must include at least 1 Village-team role.',
      totalRoles,
    };
  }
  if (evilCount >= playerCount / 2) {
    return {
      ok: false,
      error: 'Evil roles must be strictly fewer than half of total players to prevent instant turn-0 loss.',
      totalRoles,
    };
  }
  return { ok: true, totalRoles };
}
