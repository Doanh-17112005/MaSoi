import type { Language, RoleId } from '@shared/types';

export type GuideCategory = 'basics' | 'gameplay' | 'strategy' | 'examples';

export interface GuideSection {
  id: number;
  category: GuideCategory;
  title: Record<Language, string>;
  tldr: Record<Language, string>;
  body: Record<Language, string>;
  roleIds?: RoleId[];
}

export const BEGINNER_GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 1,
    category: 'basics',
    title: { en: '1. What is Werewolf?', vi: '1. Ma Sói (Werewolf) là gì?' },
    tldr: {
      en: 'A hidden-role deduction game: Wolves hunt at night, Villagers vote by day.',
      vi: 'Game suy luận ẩn vai: Sói đi săn ban đêm, Dân thảo luận và bỏ phiếu ban ngày.',
    },
    body: {
      en: 'Werewolf (Ma Sói) is a multiplayer social deduction party game played between an informed minority (Werewolves) and an uninformed majority (the Village). Players receive secret roles and alternate between Night—when hidden abilities and attacks happen—and Day—when survivors debate and vote out suspects.',
      vi: 'Ma Sói (Werewolf) là trò chơi suy luận ẩn vai giữa phe thiểu số biết nhau (Ma Sói) và phe đa số chưa biết danh tính nhau (Dân Làng). Trò chơi luân phiên giữa Ban Đêm (dùng kỹ năng bí mật) và Ban Ngày (thảo luận và bỏ phiếu treo cổ kẻ tình nghi).',
    },
  },
  {
    id: 2,
    category: 'basics',
    title: { en: '2. Objective of Each Team', vi: '2. Mục tiêu của từng phe' },
    tldr: {
      en: 'Village removes all wolves/killers; Wolves win at parity; Solo/Lovers have unique goals.',
      vi: 'Dân thắng khi diệt hết Sói/Sát Nhân; Sói thắng khi ngang quân; phe riêng có luật riêng.',
    },
    body: {
      en: 'Village wins when all Werewolves and killers (like Serial Killer) are eliminated. Werewolves win when surviving wolves equal or outnumber remaining non-wolf players (with no Serial Killer alive). Solo & Lovers factions have special survival or elimination conditions.',
      vi: 'Phe Dân Làng thắng khi tiêu diệt toàn bộ Ma Sói và Sát Nhân. Phe Ma Sói thắng khi số Sói còn sống lớn hơn hoặc bằng số người còn lại (và không còn Sát Nhân). Phe Đơn Độc và Cặp Đôi có điều kiện thắng riêng.',
    },
    roleIds: ['villager', 'werewolf', 'serial_killer', 'jester', 'cupid'],
  },
  {
    id: 3,
    category: 'basics',
    title: { en: '3. Role Explanations', vi: '3. Giải thích các vai trò' },
    tldr: {
      en: '7 Core roles + 6 Expansion roles, each with unique pixel icons and VFX.',
      vi: '7 vai Cơ Bản + 6 vai Mở Rộng, đều có biểu tượng & hiệu ứng pixel riêng.',
    },
    body: {
      en: 'Core Village roles include Villager, Seer (inspects alignment), Witch (1 Heal + 1 Poison potion), Guard (protects nightly), Hunter (retaliatory shot on death), and Cupid (links Lovers on Night 1). Expansion roles add Elder (2 lives vs wolves), Mayor (2x vote), Bodyguard (absorbs lethal hit), Jester (wins if voted out), Serial Killer, and White Werewolf.',
      vi: 'Các vai trò cốt lõi gồm Dân Làng, Tiên Tri (soi phe/vai), Phù Thủy (1 bình cứu + 1 bình độc), Bảo Vệ (che chắn mỗi đêm), Thợ Săn (kéo theo 1 người khi chết), Thần Tình Yêu (ghép Cặp Đôi đêm 1). Mở rộng có Già Làng (2 mạng), Thị Trưởng (phiếu x2), Vệ Sĩ (chịu đòn thay), Thằng Ngố (thắng khi bị treo cổ), Sát Nhân và Sói Trắng.',
    },
    roleIds: [
      'villager',
      'werewolf',
      'seer',
      'witch',
      'guard',
      'hunter',
      'cupid',
      'elder',
      'mayor',
      'bodyguard',
      'jester',
      'serial_killer',
      'white_werewolf',
    ],
  },
  {
    id: 4,
    category: 'basics',
    title: { en: '4. How to Create a Room', vi: '4. Cách tạo phòng chơi' },
    tldr: {
      en: 'Pick name, mode, privacy, and player count (4–20) from Home.',
      vi: 'Tại Sảnh Chính: nhập tên, chọn chế độ, công khai/riêng tư và số người (4–20).',
    },
    body: {
      en: 'From the Village Hub, enter a Room Name, select a Game Mode (Classic, Beginner, Advanced, Chaos, Custom), set Public or Private visibility, choose player limits (4–20), and click Create Room. Inside the Lobby you can fine-tune timers, tie rules, role abilities, and role counts.',
      vi: 'Tại Sảnh Chính, nhập Tên Phòng, chọn Chế Độ (Cổ Điển, Nhập Môn, Nâng Cao, Hỗn Loạn, Tùy Chỉnh), chọn Công Khai hoặc Riêng Tư, giới hạn 4–20 người rồi bấm Tạo Phòng. Trong Phòng Chờ bạn có thể chỉnh thời gian, luật hòa phiếu và số lượng từng vai trò.',
    },
  },
  {
    id: 5,
    category: 'basics',
    title: { en: '5. How to Join a Room', vi: '5. Cách tham gia phòng' },
    tldr: {
      en: 'Use Quick Match, public room list, 6-character code, or ?join=CODE link.',
      vi: 'Dùng Ghép Nhanh, danh sách phòng công khai, mã 6 ký tự hoặc link mời.',
    },
    body: {
      en: 'Join any public village from the live room list, click Quick Match for automatic matchmaking, enter a 6-character Room Code, or open a friend’s invitation link (?join=CODE) directly in your browser.',
      vi: 'Bạn có thể chọn một phòng trong danh sách Phòng Công Khai, bấm Ghép Nhanh, nhập Mã Phòng 6 ký tự, hoặc mở trực tiếp đường link mời (?join=MÃ_PHÒNG) từ bạn bè.',
    },
  },
  {
    id: 6,
    category: 'gameplay',
    title: { en: '6. How Role Assignment Works', vi: '6. Cơ chế chia vai trò bảo mật' },
    tldr: {
      en: 'Server shuffles roles securely; each player only receives their own secret card.',
      vi: 'Máy chủ chia bài ngẫu nhiên và cách ly hoàn toàn, không ai thấy vai người khác.',
    },
    body: {
      en: 'When the Host starts the match, the server validates the role composition against seated players and performs a cryptographically random shuffle. Each client receives ONLY their own sanitized role state—no other player’s secret role is ever transmitted.',
      vi: 'Khi Chủ Phòng bắt đầu trận, máy chủ kiểm tra cơ cấu vai trò hợp lệ rồi tráo ngẫu nhiên bằng thuật toán mật mã. Mỗi máy khách chỉ nhận duy nhất thẻ vai trò của chính mình—mọi vai trò ẩn khác được cách ly hoàn toàn.',
    },
  },
  {
    id: 7,
    category: 'gameplay',
    title: { en: '7. What Happens at Night', vi: '7. Diễn biến Ban Đêm' },
    tldr: {
      en: 'Chat locks; Wolves, Seer, Guard, Cupid act first, then Witch decides heal/poison.',
      vi: 'Chat làng khóa; Sói, Tiên Tri, Bảo Vệ, Cupid hành động trước, rồi tới Phù Thủy.',
    },
    body: {
      en: 'During Nightfall, public chat is silenced. Werewolves coordinate in private Pack Chat and vote on a victim; Seer investigates one suspect; Guard/Bodyguard shields one player; Cupid links Lovers on Night 1. If the Witch knows the wolf victim, Night enters the Witch Decision sub-stage so the Witch can Heal, Poison, or Skip.',
      vi: 'Khi Ban Đêm buông xuống, kênh chat làng bị khóa. Ma Sói trao đổi trong kênh Hang Sói và chọn nạn nhân; Tiên Tri soi 1 người; Bảo Vệ/Vệ Sĩ che chắn; Thần Tình Yêu ghép đôi đêm 1. Sau đó nếu Phù Thủy còn thuốc, Phù Thủy sẽ thấy nạn nhân bị cắn để quyết định Cứu, Độc hoặc Bỏ qua.',
    },
    roleIds: ['werewolf', 'seer', 'guard', 'bodyguard', 'cupid', 'witch'],
  },
  {
    id: 8,
    category: 'gameplay',
    title: { en: '8. What Happens During the Day', vi: '8. Diễn biến Ban Ngày' },
    tldr: {
      en: 'Dawn announces casualties (and Day 1 Mayor reveal), then Discussion opens.',
      vi: 'Bình minh báo ai ngã xuống (Ngày 1 lộ diện Thị Trưởng), sau đó bắt đầu Thảo Luận.',
    },
    body: {
      en: 'At Dawn, the server announces who perished during the night (and reveals their role if Reveal Role on Death is enabled). On Day 1 Dawn, any Mayor is publicly revealed. Survivors then enter Day Discussion to analyze clues.',
      vi: 'Khi Bình Minh lên, máy chủ thông báo những người đã ngã xuống trong đêm (và công bố vai trò nếu phòng bật luật). Vào Sáng Ngày 1, Thị Trưởng được lộ diện công khai. Sau đó mọi người bước vào phiên Thảo Luận.',
    },
    roleIds: ['mayor'],
  },
  {
    id: 9,
    category: 'gameplay',
    title: { en: '9. How Discussion Works', vi: '9. Cách thảo luận hiệu quả' },
    tldr: {
      en: 'Share clues in Village Chat; majority can click Skip to Vote to move faster.',
      vi: 'Trao đổi trong Thảo Luận Làng; quá nửa người sống có thể chuyển sớm sang Bỏ Phiếu.',
    },
    body: {
      en: 'Living players debate in Village Chat, send Quick Chat phrases, and react with emojis. If the village reaches consensus early, a majority of living players can press Skip to Vote to advance straight to Town Voting.',
      vi: 'Người chơi còn sống trao đổi qua kênh Thảo Luận Làng, dùng Câu Nhanh hoặc biểu cảm. Nếu cả làng đã thống nhất nghi phạm sớm, quá nửa số người sống có thể bấm Chuyển Sang Bỏ Phiếu để rút ngắn thời gian.',
    },
  },
  {
    id: 10,
    category: 'gameplay',
    title: { en: '10. How Voting Works', vi: '10. Cơ chế Bỏ Phiếu' },
    tldr: {
      en: 'Click a player in the town circle to vote (Mayor = 2x); ties follow room rules.',
      vi: 'Bấm trực tiếp nhân vật ở quảng trường để bỏ phiếu (Thị Trưởng x2 phiếu).',
    },
    body: {
      en: 'Each living player casts 1 vote (2 for a revealed Mayor) or chooses Abstain if enabled. Dead players and spectators cannot vote. If the vote ends in a tie, the room applies its configured Tie Rule: No Elimination, Revote among tied players, or Human Moderator Decides.',
      vi: 'Mỗi người sống có 1 lá phiếu (Thị Trưởng đã lộ diện tính 2 phiếu) hoặc Bỏ Phiếu Trắng. Người đã chết và khán giả không được bỏ phiếu. Nếu hòa phiếu, phòng áp dụng luật đã cài: Không loại ai, Bỏ phiếu lại giữa nhóm hòa, hoặc Quản Trò quyết định.',
    },
  },
  {
    id: 11,
    category: 'gameplay',
    title: { en: '11. How Players Die', vi: '11. Các nguyên nhân bị loại' },
    tldr: {
      en: 'Attacks, poison, execution, Hunter shot, Bodyguard sacrifice, or Lover heartbreak.',
      vi: 'Bị Sói/Sát Nhân tấn công, trúng độc, treo cổ, đạn Thợ Săn, Vệ Sĩ đỡ đòn hoặc theo Cặp Đôi.',
    },
    body: {
      en: 'Players can die from Werewolf attacks, Serial Killer strikes, White Werewolf betrayals, Witch Poison, Day Vote executions, Hunter retaliatory shots, Bodyguard self-sacrifice, or Lover Heartbreak cascades when their linked partner dies.',
      vi: 'Người chơi có thể bị loại do Ma Sói cắn, Sát Nhân sát hại, Sói Trắng phản bội, trúng bình độc Phù Thủy, bị treo cổ ban ngày, trúng đạn Thợ Săn, hy sinh làm Vệ Sĩ, hoặc chết theo Cặp Đôi khi người kia qua đời.',
    },
    roleIds: ['werewolf', 'serial_killer', 'white_werewolf', 'witch', 'hunter', 'bodyguard', 'cupid'],
  },
  {
    id: 12,
    category: 'gameplay',
    title: { en: '12. How Victory is Determined', vi: '12. Điều kiện xác định thắng thua' },
    tldr: {
      en: 'Server checks victory automatically after every death event.',
      vi: 'Máy chủ tự động xét thắng thua ngay sau mỗi sự kiện có người bị loại.',
    },
    body: {
      en: 'After every night resolution, hunter shot, and vote resolution, the server runs the deterministic Win Check: Jester wins immediately on day execution; Cross-team Lovers win if they are the final 2 survivors; otherwise Village wins when zero wolves/killers remain, or Werewolves win at numerical parity.',
      vi: 'Sau mỗi lần tổng kết đêm, phát súng Thợ Săn hoặc bỏ phiếu, máy chủ kiểm tra thắng thua: Thằng Ngố thắng ngay khi bị treo cổ; Cặp Đôi khác phe thắng nếu là 2 người sống cuối cùng; phe Dân thắng khi sạch Sói & Sát Nhân; phe Sói thắng khi số Sói bằng hoặc hơn phe còn lại.',
    },
    roleIds: ['jester', 'cupid', 'villager', 'werewolf', 'serial_killer'],
  },
  {
    id: 13,
    category: 'strategy',
    title: { en: '13. What Happens When Disconnected', vi: '13. Xử lý khi mất kết nối' },
    tldr: {
      en: 'You have 60 seconds to reconnect and keep your exact seat and secret role.',
      vi: 'Bạn có 60 giây để quay lại trận mà không mất vai trò hay vị trí.',
    },
    body: {
      en: 'If your internet drops or you refresh the page, your role, alive status, and room seat are preserved for a 60-second reconnect grace window. Reopening the site automatically restores you to the match. If you fail to return within 60 seconds, your character forfeits.',
      vi: 'Nếu bị rớt mạng hoặc tải lại trang, vai trò và vị trí của bạn được giữ an toàn trong 60 giây. Mở lại trang sẽ tự động kết nối bạn vào đúng ván đấu đang diễn ra. Quá 60 giây không quay lại, nhân vật sẽ bị xử thua do mất kết nối.',
    },
  },
  {
    id: 14,
    category: 'strategy',
    title: { en: '14. How to Play as a Werewolf', vi: '14. Chiến thuật khi làm Ma Sói' },
    tldr: {
      en: 'Hunt Seer/Guard at night, blend in by day, avoid obvious wolf-only vote blocks.',
      vi: 'Ưu tiên hạ Tiên Tri/Bảo Vệ ban đêm và ngụy trang tự nhiên khi bỏ phiếu ban ngày.',
    },
    body: {
      en: 'Coordinate targets in Pack Chat, eliminate confirmed Seers or Guards early, and build believable daytime alibis. Do not blindly vote with your fellow wolves every single round—sometimes voting a lost teammate keeps your cover intact.',
      vi: 'Phối hợp chọn mục tiêu trong Hang Sói, ưu tiên hạ các vai trò lộ thông tin như Tiên Tri hoặc Bảo Vệ, và giữ thái độ bình tĩnh ban ngày. Tránh hùa nhau bỏ phiếu giống hệt đồng đội quá rõ ràng.',
    },
    roleIds: ['werewolf', 'white_werewolf'],
  },
  {
    id: 15,
    category: 'strategy',
    title: { en: '15. How to Play as a Villager', vi: '15. Chiến thuật khi làm Dân Làng' },
    tldr: {
      en: 'Speak up, compare alibis, and protect confirmed Village roles.',
      vi: 'Chủ động trao đổi, đối chiếu lời khai và bảo vệ vai trò chủ lực phe Dân.',
    },
    body: {
      en: 'You are the eyes and ears of the town. Track who defends suspicious speakers, question contradictions across rounds, and protect your real Seer from false claims by comparing voting history.',
      vi: 'Bạn là đôi mắt của ngôi làng. Hãy ghi chú ai hay bênh vực người đáng nghi, đối chiếu lời khai qua từng ngày và bảo vệ Tiên Tri thật trước các màn giả dạng của Sói.',
    },
    roleIds: ['villager', 'seer'],
  },
  {
    id: 16,
    category: 'strategy',
    title: { en: '16. How to Use Special Abilities', vi: '16. Mẹo dùng kỹ năng đặc biệt' },
    tldr: {
      en: 'Save Witch Poison for strong leads; rotate Guard protection smartly.',
      vi: 'Giữ Bình Độc cho mục tiêu chắc chắn; luân phiên bảo vệ Tiên Tri/Thị Trưởng.',
    },
    body: {
      en: 'Guard should rotate protection between the Seer, Mayor, and themselves. Witch should avoid wasting Poison on Night 1 before gathering daytime voting evidence. Hunter should always name a prime suspect aloud before dying.',
      vi: 'Bảo Vệ nên luân phiên che chắn cho Tiên Tri, Thị Trưởng và bản thân. Phù Thủy nên giữ bình độc cho đến khi có manh mối rõ ràng. Thợ Săn nên nhắm sẵn nghi phạm hàng đầu mỗi ngày.',
    },
    roleIds: ['guard', 'witch', 'hunter', 'bodyguard', 'elder'],
  },
  {
    id: 17,
    category: 'strategy',
    title: { en: '17. Common Beginner Mistakes', vi: '17. Những lỗi người mới hay mắc' },
    tldr: {
      en: 'Don’t reveal Seer too early, don’t random-poison Night 1, never stay silent.',
      vi: 'Đừng lộ Tiên Tri quá sớm, đừng ném độc bừa Đêm 1, đừng im lặng suốt trận.',
    },
    body: {
      en: 'Avoid revealing Seer or Witch on Day 1 without a confirmed Werewolf lead, avoid random Day 1 Witch poisoning, never go completely silent as a Villager, and never reveal your lover unless survival forces your hand.',
      vi: 'Tránh lộ vai Tiên Tri/Phù Thủy quá sớm khi chưa soi trúng Sói, không ném bình độc bừa bãi ở Đêm 1, không im lặng suốt trận khi làm Dân, và giữ bí mật Cặp Đôi tuyệt đối.',
    },
    roleIds: ['seer', 'witch', 'villager', 'cupid'],
  },
  {
    id: 18,
    category: 'examples',
    title: { en: '18. Example Complete Game', vi: '18. Ví dụ một ván đấu trọn vẹn' },
    tldr: {
      en: 'Follow a real 6-player match from Night 1 Heal to Day 2 Village victory.',
      vi: 'Xem mẫu trọn vẹn 1 ván 6 người từ Đêm 1 tới lúc Phe Dân chiến thắng.',
    },
    body: {
      en: 'Example (6 players): 2 Werewolves (Alex, Bella), Seer (Cara), Witch (Dan), Guard (Eli), Villager (Finn). Night 1: Wolves target Cara, Guard shields Finn, and Seer Cara inspects Alex (Evil!). Witch Dan sees Cara is attacked and uses the Heal Potion—Dawn is peaceful! Day 1: Cara reveals Alex is Evil, and the town executes Alex. Night 2: Bella bites Cara (Witch already spent Heal), while Dan uses Poison on Bella—at Dawn Day 2 both Cara and Bella fall. With zero Werewolves left, the Village wins!',
      vi: 'Ví dụ 6 người: 2 Sói (An, Bình), Tiên Tri (Chi), Phù Thủy (Dũng), Bảo Vệ (Em), Dân (Phúc). Đêm 1: Sói cắn Chi, Bảo Vệ che Phúc, Tiên Tri Chi soi An (Phe Ác!). Phù Thủy Dũng thấy Chi bị cắn nên dùng Bình Cứu—Sáng Ngày 1 bình yên! Ngày 1: Chi công khai An là Sói; dân làng treo cổ An. Đêm 2: Bình cắn Chi, Dũng dùng Bình Độc hạ Bình—Sáng Ngày 2 cả Chi và Bình đều ngã xuống, sạch bóng Sói, Phe Dân thắng!',
    },
    roleIds: ['werewolf', 'seer', 'witch', 'guard', 'villager'],
  },
  {
    id: 19,
    category: 'examples',
    title: { en: '19. Glossary of Werewolf Terms', vi: '19. Thuật ngữ thường dùng' },
    tldr: {
      en: 'Quick definitions for Parity, Counter-claim, Mislynch, and Heartbreak.',
      vi: 'Giải nghĩa nhanh các thuật ngữ: Treo nhầm, Đấu khẩu, Cân bằng, Chết theo.',
    },
    body: {
      en: 'Parity: Equal wolves and non-wolves (Wolf win). Counter-claim: Two players claiming the same special role. Pocket: Gaining a villager’s blind trust as a wolf. Mislynch: Executing an innocent town member. Heartbreak: Secondary lover death.',
      vi: 'Treo nhầm (Mislynch): Treo cổ nhầm người phe Dân. Nhảy vai / Đấu khẩu (Counter-claim): Hai người cùng nhận 1 vai trò đặc biệt. Cân bằng (Parity): Số Sói bằng số Dân còn lại. Gãy gánh (Heartbreak): Chết theo người yêu.',
    },
  },
  {
    id: 20,
    category: 'examples',
    title: { en: '20. Frequently Asked Questions', vi: '20. Câu hỏi thường gặp (FAQ)' },
    tldr: {
      en: 'Dead players cannot leak info to living players; play online with friends via link.',
      vi: 'Người chết chỉ chat ở kênh Linh Hồn; gửi link/mã phòng để bạn bè vào chơi chung.',
    },
    body: {
      en: 'Q: Can dead players tell alive friends who the wolves are? A: No—dead players are isolated in Dead Spirits chat until the match concludes. Q: Can I play with friends over the Internet? A: Yes—share your 6-character code or invitation link over LAN or Cloudflare Tunnel.',
      vi: 'Hỏi: Người đã chết có nhắn được cho người sống biết ai là Sói không? Đáp: Không—người chết chỉ nói chuyện ở kênh Linh Hồn riêng biệt cho đến hết ván. Hỏi: Có chơi qua mạng Internet với bạn bè được không? Đáp: Có—chỉ cần gửi mã phòng 6 ký tự hoặc link mời.',
    },
  },
];
