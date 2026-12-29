import { ROLE_REGISTRY } from '@shared/roles';
import type { Language, RoleId, TeamId } from '@shared/types';

export function getFactionTextClass(roleId: RoleId, teamOverride?: TeamId): string {
  const team = teamOverride || ROLE_REGISTRY[roleId].team;
  if (roleId === 'serial_killer') return 'tos-faction-killer tos-outline-sm font-bold';
  if (roleId === 'jester') return 'tos-faction-jester tos-outline-sm font-bold';
  if (team === 'lovers') return 'tos-faction-lovers tos-outline-sm font-bold';
  if (team === 'werewolf' || roleId === 'werewolf' || roleId === 'white_werewolf') {
    return 'tos-faction-werewolf tos-outline-sm font-bold';
  }
  return 'tos-faction-village tos-outline-sm font-bold';
}

export function getRoleGoalText(roleId: RoleId, team: TeamId, lang: Language): string {
  if (team === 'lovers') {
    return lang === 'vi'
      ? 'Sống sót đến cuối cùng cùng người yêu.'
      : 'Survive to the end alongside your Lover.';
  }
  if (roleId === 'jester') {
    return lang === 'vi'
      ? 'Lừa dân làng treo cổ bạn vào ban ngày.'
      : 'Trick the town into lynching you by day.';
  }
  if (roleId === 'serial_killer') {
    return lang === 'vi'
      ? 'Là người sống sót cuối cùng trong làng.'
      : 'Kill everyone who stands against you.';
  }
  if (roleId === 'white_werewolf') {
    return lang === 'vi'
      ? 'Trở thành con sói và kẻ sống sót cuối cùng.'
      : 'Eliminate both villagers and rival wolves.';
  }
  if (team === 'werewolf' || roleId === 'werewolf') {
    return lang === 'vi'
      ? 'Tiêu diệt toàn bộ dân làng để chiếm ngôi làng.'
      : 'Eliminate all villagers and rule the town.';
  }
  return lang === 'vi'
    ? 'Treo cổ toàn bộ Ma Sói và thế lực ác.'
    : 'Lynch every criminal and evildoer.';
}
