import { ROLE_REGISTRY } from '@shared/roles';
import type {
  DeathCause,
  GameMode,
  GamePhase,
  Language,
  NightActionType,
  PublicGameEvent,
  RoleId,
  TeamId,
  WinnerTeam,
} from '@shared/types';

export const TRANSLATIONS: Record<Language, Record<string, string>> = {
  en: {
    appTitle: 'WEREWOLF ONLINE',
    appSubtitle: 'Ma Sói Online',
    navHome: 'Village Hub',
    navLearn: 'Learn & Tutorial',
    navRoles: 'Role Guide',
    navProfile: 'Profile',
    navSocial: 'Friends & Social',
    navSettings: 'Settings',
    logout: 'Logout',
    langSwitchLabel: 'VI / EN',
    // Auth
    heroBadge: 'Real-Time Social Deduction',
    heroHeading: 'Deceive by Night. Survive the Day.',
    heroDesc:
      'Enter a moonlit gothic village with 4 to 20 real players. Server-authoritative hidden roles, private Werewolf pack channels, and tactical voting over WebSockets.',
    featureSecret: 'Secret Roles',
    featureSecretSub: 'Server-isolated state',
    featureModes: '5 Game Modes',
    featureModesSub: 'Classic to Chaos',
    featureBilingual: 'EN & VI Ready',
    featureBilingualSub: 'Full tutorial included',
    tabRegister: 'Register',
    tabLogin: 'Login',
    usernameLabel: 'Villager Username',
    passwordLabel: 'Password',
    createAccount: 'Join the Village',
    enterVillage: 'Enter Village',
    connecting: 'Connecting...',
    inviteBanner: 'You have an invitation for room',
    // Home
    playNowQuick: 'Quick Match',
    quickMatchDesc: 'Jump straight into an open public village matching your selected mode.',
    createRoomTitle: 'Create Village Room',
    roomNameLabel: 'Room Name',
    createRoomBtn: 'Create Room',
    joinRoomTitle: 'Join by Room Code',
    roomCodePlaceholder: '6-CHAR CODE',
    joinRoomBtn: 'Join Room',
    spectateBtn: 'Spectate',
    publicRoomsTitle: 'Open Public Villages',
    refreshRooms: 'Refresh',
    noPublicRooms: 'No public villages waiting right now. Create one or press Quick Match!',
    playersCount: 'Players',
    publicRoom: 'Public',
    privateRoom: 'Private',
    // Lobby
    lobbyTitle: 'Village Gathering',
    roomCode: 'Room Code',
    copyInviteLink: 'Copy Invite Link',
    copied: 'Copied!',
    hostBadge: 'Host',
    modBadge: 'Moderator',
    readyBadge: 'Ready',
    waitingBadge: 'Waiting',
    readyBtn: 'Ready Up',
    unreadyBtn: 'Cancel Ready',
    startGameBtn: 'Start Game',
    leaveRoomBtn: 'Leave Room',
    kickBtn: 'Kick',
    makeHostBtn: 'Make Host',
    lobbySettingsTitle: 'Game Rules & Settings',
    modeLabel: 'Game Mode',
    moderatorModeLabel: 'Moderator Mode',
    modAuto: 'Automated Server',
    modHuman: 'Human Host Moderator (Non-playing)',
    minPlayersLabel: 'Min Players',
    maxPlayersLabel: 'Max Players',
    nightSecLabel: 'Night (s)',
    discussSecLabel: 'Discussion (s)',
    voteSecLabel: 'Voting (s)',
    revealOnDeathLabel: 'Reveal role upon elimination',
    allowSpectatorsLabel: 'Allow spectators',
    allowDeadChatLabel: 'Allow Dead Spirits chat',
    allowAbstainLabel: 'Allow Abstain votes',
    allowVoteChangeLabel: 'Allow changing vote before timer ends',
    tieRuleLabel: 'Tie Resolution',
    tieNoElim: 'No Elimination',
    tieRevote: 'Revote Tied Players',
    tieHost: 'Human Moderator Decides',
    seerModeLabel: 'Seer Result',
    seerTeam: 'Faction (Good / Evil)',
    seerExact: 'Exact Role',
    roleCompositionTitle: 'Role Composition',
    autoBalanceBtn: 'Auto-Balance for Seats',
    roleBalanceValid: 'Balanced for active seats',
    roleBalanceNeedMore: 'Adjust roles to match active players',
    inviteFriendLabel: 'Invite Online Friend',
    inviteSent: 'Invite sent!',
    // Game Room
    phaseLabel: 'Phase',
    roundLabel: 'Round',
    pausedBadge: 'PAUSED',
    rulesBtn: 'Rules Reference',
    yourRoleCard: 'Your Secret Role',
    peekRole: 'Show Role',
    hideRole: 'Hide Role',
    spectatorNotice: 'Spectator View — Hidden roles and secret chats remain masked.',
    moderatorNotice: 'Human Moderator View — You oversee phases and announcements without playing.',
    teammatesLabel: 'Pack Teammates',
    loverLabel: 'Linked Lover',
    seerLogTitle: 'Seer Visions',
    witchPotionsTitle: 'Witch Satchel',
    healPotion: 'Heal Potion',
    poisonPotion: 'Poison Potion',
    available: 'Ready',
    spent: 'Used',
    wolfVictimAlert: 'Tonight’s Werewolf Target',
    elderLivesLabel: 'Elder Armor Lives',
    powersDisabledWarning: 'Village special powers were lost when the Elder fell!',
    actionPanelTitle: 'Night & Phase Actions',
    waitingNightNotice: 'Moonlight settles over the village. Wait for night actors to finish...',
    confirmActionBtn: 'Submit Action',
    actionSubmitted: 'Action Locked In',
    witchStageWait: 'Waiting for Werewolves & night roles before Witch acts...',
    skipWitchBtn: 'Save Potions (Skip)',
    healActionBtn: 'Use Heal Potion',
    poisonActionBtn: 'Use Poison Potion',
    cupidPickHint: 'Select 2 distinct players to link as Lovers.',
    dayDiscussionTitle: 'Village Council Discussion',
    skipToVoteBtn: 'Skip to Vote',
    skipVotesCount: 'Skip votes',
    votingTitle: 'Cast Execution Vote',
    abstainBtn: 'Abstain (No Elimination)',
    revoteNotice: 'TIE REVOTE — Only tied suspects can be voted!',
    voteLockedBadge: 'Vote Submitted',
    hunterShotTitle: 'Hunter’s Final Shot!',
    hunterShotDesc: 'You have been struck down. Choose one living player to shoot, or hold fire.',
    holdFireBtn: 'Hold Fire (No Shot)',
    modControlsTitle: 'Moderator Controls',
    modAdvanceBtn: 'Advance Phase',
    modPauseBtn: 'Pause Timers',
    modResumeBtn: 'Resume Timers',
    modAnnouncePlaceholder: 'Broadcast moderator decree...',
    modSendBtn: 'Announce',
    modBreakTieTitle: 'Break Vote Tie',
    // Chat & Logs
    tabPublicChat: 'Village Chat',
    tabWolfChat: 'Pack Chat',
    tabDeadChat: 'Dead Spirits',
    tabGameLog: 'Chronicle Log',
    tabLobbyChat: 'Lobby Chat',
    chatPlaceholder: 'Write a message...',
    sendBtn: 'Send',
    quickChatLabel: 'Quick Chat',
    reportPlayerBtn: 'Report',
    blockPlayerBtn: 'Block',
    // Results
    victoryTitle: 'Match Concluded',
    winningTeamLabel: 'Winning Faction',
    allRolesTitle: 'True Identities & Performance',
    nightByNightTitle: 'Night & Day Chronicle',
    rematchBtn: 'Return to Lobby (Rematch)',
    leaveToHomeBtn: 'Back to Village Hub',
    aliveLabel: 'Alive',
    eliminatedLabel: 'Eliminated',
    wonLabel: 'Victory',
    lostLabel: 'Defeat',
    // Profile & Social & Settings
    gamesPlayed: 'Games Played',
    winsLabel: 'Wins',
    lossesLabel: 'Losses',
    winRateLabel: 'Win Rate',
    favoriteRolesTitle: 'Favorite Roles',
    roleStatsTitle: 'Statistics by Role',
    recentMatchesTitle: 'Recent Matches',
    achievementsTitle: 'Achievements',
    editProfileTitle: 'Customize Identity',
    saveProfileBtn: 'Save Profile',
    friendsTitle: 'Friends & Presence',
    addFriendPlaceholder: 'Enter username...',
    addFriendBtn: 'Add Friend',
    incomingRequests: 'Incoming Requests',
    acceptBtn: 'Accept',
    invitesTitle: 'Room Invitations',
    joinInviteBtn: 'Join',
    dismissBtn: 'Dismiss',
    blockedTitle: 'Blocked Players',
    unblockBtn: 'Unblock',
    reportTitle: 'Report Misconduct',
    submitReportBtn: 'Submit Report',
    settingsTitle: 'Audio, Visual & Language Settings',
    languageLabel: 'Interface Language',
    reducedMotionLabel: 'Reduced Motion (Accessibility)',
    fullscreenBtn: 'Toggle Fullscreen',
    // Tutorial
    guideTabLabel: 'Complete 20-Chapter Guide',
    practiceTabLabel: 'Interactive Practice Match',
    tutorialBotTag: '[TUTORIAL BOT]',
    startPracticeBtn: 'Start Guided Practice',
    resetPracticeBtn: 'Restart Practice',
    // Phases
    phase_LOBBY: 'Lobby',
    phase_ROLE_ASSIGNMENT: 'Role Reveal',
    phase_NIGHT: 'Nightfall',
    phase_NIGHT_RESOLUTION: 'Night Resolution',
    phase_HUNTER_SHOT: 'Hunter’s Retaliation',
    phase_DAY_ANNOUNCEMENT: 'Dawn Announcement',
    phase_DISCUSSION: 'Day Discussion',
    phase_VOTING: 'Town Voting',
    phase_VOTE_RESOLUTION: 'Vote Verdict',
    phase_WIN_CHECK: 'Victory Check',
    phase_GAME_FINISHED: 'Game Over',
    // Teams & Winners
    team_village: 'Village',
    team_werewolf: 'Werewolves',
    team_lovers: 'Lovers',
    team_solo: 'Solo',
    winner_village: 'The Village Prevails!',
    winner_werewolf: 'Werewolves Conquer the Village!',
    winner_lovers: 'Eternal Lovers Triumph!',
    winner_jester: 'The Jester Fools Everyone!',
    winner_serial_killer: 'The Serial Killer Stands Alone!',
    winner_white_werewolf: 'The White Werewolf Claims Victory!',
    winner_draw: 'Nobody Survived the Blood Moon!',
    // Modes
    mode_classic: 'Classic',
    mode_beginner: 'Beginner',
    mode_advanced: 'Advanced',
    mode_chaos: 'Chaos',
    mode_custom: 'Custom',
    // Death Causes
    cause_werewolf_attack: 'Mauled by Werewolves',
    cause_white_werewolf_attack: 'Slain by the White Werewolf',
    cause_serial_killer_attack: 'Murdered by Serial Killer',
    cause_witch_poison: 'Poisoned by Witch',
    cause_day_vote: 'Executed by Town Vote',
    cause_hunter_shot: 'Shot by Hunter',
    cause_lover_heartbreak: 'Died of Heartbreak (Lover)',
    cause_bodyguard_sacrifice: 'Sacrificed Protecting Target',
    cause_disconnect_forfeit: 'Forfeited Connection',
  },
  vi: {
    appTitle: 'MA SÓI ONLINE',
    appSubtitle: 'Werewolf Online',
    navHome: 'Sảnh Chính',
    navLearn: 'Hướng Dẫn & Tập Chơi',
    navRoles: 'Từ Điển Vai Trò',
    navProfile: 'Hồ Sơ',
    navSocial: 'Bạn Bè & Xã Hội',
    navSettings: 'Cài Đặt',
    logout: 'Đăng Xuất',
    langSwitchLabel: 'VI / EN',
    // Auth
    heroBadge: 'Suy Luận Ẩn Vai Thời Gian Thực',
    heroHeading: 'Ẩn Mình Trong Đêm. Sống Sót Ban Ngày.',
    heroDesc:
      'Bước vào ngôi làng huyền bí dưới ánh trăng máu cùng 4 đến 20 người chơi thật. Phân vai bảo mật từ máy chủ, kênh chat riêng phe Sói và bỏ phiếu trực tuyến qua WebSocket.',
    featureSecret: 'Vai Trò Bí Mật',
    featureSecretSub: 'Máy chủ kiểm soát hoàn toàn',
    featureModes: '5 Chế Độ Chơi',
    featureModesSub: 'Từ Cơ Bản đến Hỗn Loạn',
    featureBilingual: 'Song Ngữ Việt / Anh',
    featureBilingualSub: 'Kèm hướng dẫn nhập môn',
    tabRegister: 'Đăng Ký',
    tabLogin: 'Đăng Nhập',
    usernameLabel: 'Tên Tài Khoản',
    passwordLabel: 'Mật Khẩu',
    createAccount: 'Gia Nhập Ngôi Làng',
    enterVillage: 'Vào Làng',
    connecting: 'Đang kết nối...',
    inviteBanner: 'Bạn có lời mời vào phòng',
    // Home
    playNowQuick: 'Ghép Nhanh',
    quickMatchDesc: 'Tham gia ngay một phòng công khai đang mở theo chế độ bạn chọn.',
    createRoomTitle: 'Tạo Phòng Mới',
    roomNameLabel: 'Tên Phòng',
    createRoomBtn: 'Tạo Phòng',
    joinRoomTitle: 'Vào Phòng Bằng Mã',
    roomCodePlaceholder: 'MÃ 6 KÝ TỰ',
    joinRoomBtn: 'Vào Phòng',
    spectateBtn: 'Xem Trận',
    publicRoomsTitle: 'Các Phòng Công Khai Đang Mở',
    refreshRooms: 'Làm Mới',
    noPublicRooms: 'Hiện chưa có phòng công khai nào. Hãy tạo phòng mới hoặc bấm Ghép Nhanh!',
    playersCount: 'Người chơi',
    publicRoom: 'Công khai',
    privateRoom: 'Riêng tư',
    // Lobby
    lobbyTitle: 'Phòng Chờ Ngôi Làng',
    roomCode: 'Mã Phòng',
    copyInviteLink: 'Sao Chép Link Mời',
    copied: 'Đã sao chép!',
    hostBadge: 'Chủ Phòng',
    modBadge: 'Quản Trò',
    readyBadge: 'Sẵn Sàng',
    waitingBadge: 'Đang Chờ',
    readyBtn: 'Sẵn Sàng',
    unreadyBtn: 'Hủy Sẵn Sàng',
    startGameBtn: 'Bắt Đầu Trận',
    leaveRoomBtn: 'Rời Phòng',
    kickBtn: 'Mời Ra',
    makeHostBtn: 'Nhường Quyền',
    lobbySettingsTitle: 'Luật Chơi & Cài Đặt Phòng',
    modeLabel: 'Chế Độ Chơi',
    moderatorModeLabel: 'Kiểu Quản Trò',
    modAuto: 'Máy Chủ Tự Động',
    modHuman: 'Chủ Phòng Làm Quản Trò (Không chơi)',
    minPlayersLabel: 'Tối Thiểu',
    maxPlayersLabel: 'Tối Đa',
    nightSecLabel: 'Ban Đêm (s)',
    discussSecLabel: 'Thảo Luận (s)',
    voteSecLabel: 'Bỏ Phiếu (s)',
    revealOnDeathLabel: 'Công bố vai trò khi có người bị loại',
    allowSpectatorsLabel: 'Cho phép khán giả theo dõi',
    allowDeadChatLabel: 'Cho phép kênh chat Linh Hồn (người đã chết)',
    allowAbstainLabel: 'Cho phép bỏ phiếu trắng',
    allowVoteChangeLabel: 'Cho phép đổi phiếu trước khi hết giờ',
    tieRuleLabel: 'Xử Lý Hòa Phiếu',
    tieNoElim: 'Không Loại Ai',
    tieRevote: 'Bỏ Phiếu Lại Người Hòa',
    tieHost: 'Quản Trò Quyết Định',
    seerModeLabel: 'Kết Quả Tiên Tri',
    seerTeam: 'Phe (Thiện / Ác)',
    seerExact: 'Vai Trò Chính Xác',
    roleCompositionTitle: 'Cơ Cấu Vai Trò',
    autoBalanceBtn: 'Tự Cân Bằng Theo Số Người',
    roleBalanceValid: 'Đã cân bằng hợp lệ',
    roleBalanceNeedMore: 'Hãy chỉnh số vai trò khớp với số người chơi',
    inviteFriendLabel: 'Mời Bạn Đang Online',
    inviteSent: 'Đã gửi lời mời!',
    // Game Room
    phaseLabel: 'Giai Đoạn',
    roundLabel: 'Ngày/Đêm',
    pausedBadge: 'TẠM DỪNG',
    rulesBtn: 'Tra Cứu Luật',
    yourRoleCard: 'Thẻ Vai Trò Bí Mật',
    peekRole: 'Hiện Vai',
    hideRole: 'Ẩn Vai',
    spectatorNotice: 'Chế độ Khán Giả — Mọi vai trò và kênh chat bí mật đều được che giấu.',
    moderatorNotice: 'Chế độ Quản Trò — Bạn điều phối các giai đoạn và thông báo mà không tham gia bỏ phiếu.',
    teammatesLabel: 'Đồng Đội Bầy Sói',
    loverLabel: 'Người Yêu Định Mệnh',
    seerLogTitle: 'Nhật Ký Tiên Tri',
    witchPotionsTitle: 'Túi Thuốc Phù Thủy',
    healPotion: 'Bình Cứu',
    poisonPotion: 'Bình Độc',
    available: 'Còn',
    spent: 'Đã Dùng',
    wolfVictimAlert: 'Nạn Nhân Bị Sói Cắn Đêm Nay',
    elderLivesLabel: 'Mạng Già Làng Còn Lại',
    powersDisabledWarning: 'Kỹ năng phe Dân đã bị vô hiệu hóa do Già Làng bị loại!',
    actionPanelTitle: 'Bảng Hành Động',
    waitingNightNotice: 'Màn đêm buông xuống ngôi làng. Hãy chờ các vai trò đêm hoàn tất...',
    confirmActionBtn: 'Xác Nhận Hành Động',
    actionSubmitted: 'Đã Chốt Hành Động',
    witchStageWait: 'Đang chờ Ma Sói và các vai đầu đêm chọn mục tiêu...',
    skipWitchBtn: 'Giữ Thuốc (Bỏ Qua)',
    healActionBtn: 'Dùng Bình Cứu',
    poisonActionBtn: 'Dùng Bình Độc',
    cupidPickHint: 'Chọn 2 người chơi khác nhau để ghép thành Cặp Đôi.',
    dayDiscussionTitle: 'Hội Đồng Thảo Luận Ban Ngày',
    skipToVoteBtn: 'Chuyển Sang Bỏ Phiếu',
    skipVotesCount: 'Phiếu bỏ qua thảo luận',
    votingTitle: 'Bỏ Phiếu Treo Cổ',
    abstainBtn: 'Bỏ Phiếu Trắng (Không Loại)',
    revoteNotice: 'BỎ PHIẾU LẠI — Chỉ được bầu trong nhóm hòa phiếu!',
    voteLockedBadge: 'Đã Gửi Lá Phiếu',
    hunterShotTitle: 'Phát Súng Cuối Của Thợ Săn!',
    hunterShotDesc: 'Bạn vừa bị loại. Hãy chọn ngay một người còn sống để bắn hạ hoặc giữ đạn.',
    holdFireBtn: 'Không Bắn Ai',
    modControlsTitle: 'Bảng Điều Khiển Quản Trò',
    modAdvanceBtn: 'Qua Giai Đoạn Tiếp Theo',
    modPauseBtn: 'Tạm Dừng Đồng Hồ',
    modResumeBtn: 'Tiếp Tục Đồng Hồ',
    modAnnouncePlaceholder: 'Gửi thông báo chính thức của Quản Trò...',
    modSendBtn: 'Phát Thông Báo',
    modBreakTieTitle: 'Phá Thế Hòa Phiếu',
    // Chat & Logs
    tabPublicChat: 'Thảo Luận Làng',
    tabWolfChat: 'Hang Sói',
    tabDeadChat: 'Linh Hồn',
    tabGameLog: 'Nhật Ký Ván',
    tabLobbyChat: 'Chat Phòng Chờ',
    chatPlaceholder: 'Nhập tin nhắn...',
    sendBtn: 'Gửi',
    quickChatLabel: 'Câu Nhanh',
    reportPlayerBtn: 'Báo Cáo',
    blockPlayerBtn: 'Chặn',
    // Results
    victoryTitle: 'Trận Đấu Kết Thúc',
    winningTeamLabel: 'Phe Chiến Thắng',
    allRolesTitle: 'Lộ Diện Toàn Bộ Vai Trò',
    nightByNightTitle: 'Diễn Biến Từng Đêm & Ngày',
    rematchBtn: 'Về Phòng Chờ (Chơi Lại)',
    leaveToHomeBtn: 'Về Sảnh Chính',
    aliveLabel: 'Sống Sót',
    eliminatedLabel: 'Đã Loại',
    wonLabel: 'Thắng',
    lostLabel: 'Thua',
    // Profile & Social & Settings
    gamesPlayed: 'Số Trận',
    winsLabel: 'Thắng',
    lossesLabel: 'Thua',
    winRateLabel: 'Tỉ Lệ Thắng',
    favoriteRolesTitle: 'Vai Trò Sở Trường',
    roleStatsTitle: 'Thống Kê Từng Vai Trò',
    recentMatchesTitle: 'Lịch Sử Đấu Gần Đây',
    achievementsTitle: 'Thành Tựu Đã Mở Khóa',
    editProfileTitle: 'Tùy Chỉnh Danh Tính',
    saveProfileBtn: 'Lưu Hồ Sơ',
    friendsTitle: 'Danh Sách Bạn Bè',
    addFriendPlaceholder: 'Nhập tên tài khoản...',
    addFriendBtn: 'Kết Bạn',
    incomingRequests: 'Lời Mời Kết Bạn',
    acceptBtn: 'Chấp Nhận',
    invitesTitle: 'Lời Mời Vào Phòng',
    joinInviteBtn: 'Tham Gia',
    dismissBtn: 'Bỏ Qua',
    blockedTitle: 'Người Chơi Đã Chặn',
    unblockBtn: 'Bỏ Chặn',
    reportTitle: 'Báo Cáo Vi Phạm',
    submitReportBtn: 'Gửi Báo Cáo',
    settingsTitle: 'Âm Thanh, Giao Diện & Ngôn Ngữ',
    languageLabel: 'Ngôn Ngữ Hiển Thị',
    reducedMotionLabel: 'Giảm Chuyển Động (Trợ Năng)',
    fullscreenBtn: 'Toàn Màn Hình',
    // Tutorial
    guideTabLabel: 'Cẩm Nang 20 Chương Cho Người Mới',
    practiceTabLabel: 'Ván Tập Chơi Tương Tác',
    tutorialBotTag: '[BOT HƯỚNG DẪN]',
    startPracticeBtn: 'Bắt Đầu Ván Tập',
    resetPracticeBtn: 'Chơi Lại Ván Tập',
    // Phases
    phase_LOBBY: 'Phòng Chờ',
    phase_ROLE_ASSIGNMENT: 'Phát Vai Trò',
    phase_NIGHT: 'Ban Đêm',
    phase_NIGHT_RESOLUTION: 'Tổng Kết Đêm',
    phase_HUNTER_SHOT: 'Thợ Săn Nổ Súng',
    phase_DAY_ANNOUNCEMENT: 'Thông Báo Bình Minh',
    phase_DISCUSSION: 'Thảo Luận Ban Ngày',
    phase_VOTING: 'Bỏ Phiếu Ban Ngày',
    phase_VOTE_RESOLUTION: 'Kết Quả Bỏ Phiếu',
    phase_WIN_CHECK: 'Kiểm Tra Thắng Thua',
    phase_GAME_FINISHED: 'Kết Thúc Ván',
    // Teams & Winners
    team_village: 'Phe Dân Làng',
    team_werewolf: 'Phe Ma Sói',
    team_lovers: 'Cặp Đôi',
    team_solo: 'Đơn Độc',
    winner_village: 'Phe Dân Làng Chiến Thắng!',
    winner_werewolf: 'Đàn Ma Sói Thống Trị Ngôi Làng!',
    winner_lovers: 'Cặp Đôi Định Mệnh Chiến Thắng!',
    winner_jester: 'Thằng Ngố Đánh Lừa Cả Làng Thành Công!',
    winner_serial_killer: 'Sát Nhân Hàng Loạt Sống Sót Cuối Cùng!',
    winner_white_werewolf: 'Sói Trắng Chiến Thắng Đơn Độc!',
    winner_draw: 'Không Ai Sống Sót Qua Đêm Trăng Máu!',
    // Modes
    mode_classic: 'Cổ Điển',
    mode_beginner: 'Nhập Môn',
    mode_advanced: 'Nâng Cao',
    mode_chaos: 'Hỗn Loạn',
    mode_custom: 'Tùy Chỉnh',
    // Death Causes
    cause_werewolf_attack: 'Bị Ma Sói cắn',
    cause_white_werewolf_attack: 'Bị Sói Trắng sát hại',
    cause_serial_killer_attack: 'Bị Sát Nhân hạ sát',
    cause_witch_poison: 'Trúng độc của Phù Thủy',
    cause_day_vote: 'Bị dân làng treo cổ',
    cause_hunter_shot: 'Trúng đạn của Thợ Săn',
    cause_lover_heartbreak: 'Chết theo người yêu',
    cause_bodyguard_sacrifice: 'Hy sinh bảo vệ mục tiêu',
    cause_disconnect_forfeit: 'Mất kết nối quá lâu',
  },
};

export function formatPhase(phase: GamePhase, lang: Language): string {
  return TRANSLATIONS[lang][`phase_${phase}`] || phase;
}

export function formatTeam(team: TeamId, lang: Language): string {
  return TRANSLATIONS[lang][`team_${team}`] || team;
}

export function formatWinner(winner: WinnerTeam, lang: Language): string {
  return TRANSLATIONS[lang][`winner_${winner}`] || winner;
}

export function formatMode(mode: GameMode, lang: Language): string {
  return TRANSLATIONS[lang][`mode_${mode}`] || mode;
}

export function formatDeathCause(cause: DeathCause | null, lang: Language): string {
  if (!cause) return '';
  return TRANSLATIONS[lang][`cause_${cause}`] || cause;
}

export function formatNightAction(actionType: NightActionType, lang: Language): string {
  const map: Record<NightActionType, Record<Language, string>> = {
    werewolf_kill: { en: 'Hunt Victim', vi: 'Cắn Nạn Nhân' },
    white_wolf_kill: { en: 'Betray Packmate', vi: 'Cắn Đồng Đội Sói' },
    seer_investigate: { en: 'Inspect Role', vi: 'Soi Phe / Vai' },
    guard_protect: { en: 'Guard Shield', vi: 'Bảo Vệ' },
    bodyguard_protect: { en: 'Stand Watch', vi: 'Che Chở (Đỡ Đòn)' },
    witch_heal: { en: 'Heal Potion', vi: 'Bình Cứu' },
    witch_poison: { en: 'Poison Potion', vi: 'Bình Độc' },
    witch_skip: { en: 'Save Potions', vi: 'Giữ Thuốc' },
    cupid_link: { en: 'Link Lovers', vi: 'Ghép Đôi' },
    sk_kill: { en: 'Serial Kill', vi: 'Sát Hại' },
    skip: { en: 'Skip Turn', vi: 'Bỏ Qua' },
  };
  return map[actionType]?.[lang] ?? actionType;
}

export function formatPublicEvent(ev: PublicGameEvent, lang: Language): string {
  const p = ev.params || {};
  const roleLabel =
    p.role && p.role !== 'hidden'
      ? ROLE_REGISTRY[String(p.role) as RoleId]?.name[lang] ?? String(p.role)
      : '';
  const roleTag = roleLabel ? ` (${roleLabel})` : '';
  const prefix = `[V${ev.round}]`;
  const prefixEn = `[R${ev.round}]`;
  const head = lang === 'vi' ? prefix : prefixEn;

  switch (ev.type) {
    case 'GAME_STARTED':
      return lang === 'vi'
        ? `${head} Trận đấu bắt đầu với ${p.playerCount ?? '?'} người chơi.`
        : `${head} Match started with ${p.playerCount ?? '?'} players.`;
    case 'NIGHT_STARTED':
      return lang === 'vi'
        ? `${head} Đêm thứ ${ev.round} buông xuống.`
        : `${head} Night ${ev.round} began.`;
    case 'CUPID_LINKED':
      return lang === 'vi'
        ? `${head} Thần Tình Yêu đã se duyên một cặp đôi.`
        : `${head} Cupid bound two players as Lovers.`;
    case 'ELDER_SURVIVED':
      return lang === 'vi'
        ? `${head} Già Làng ${p.playerName ?? ''} đã chặn đứng đòn tấn công đầu tiên!`
        : `${head} Elder ${p.playerName ?? ''} survived the first attack!`;
    case 'PLAYER_DIED':
      return lang === 'vi'
        ? `${head} ${p.playerName ?? 'Người chơi'} bị loại (${formatDeathCause(String(p.cause || '') as DeathCause, 'vi')})${roleTag}.`
        : `${head} ${p.playerName ?? 'Player'} eliminated (${formatDeathCause(String(p.cause || '') as DeathCause, 'en')})${roleTag}.`;
    case 'MAYOR_REVEALED':
      return lang === 'vi'
        ? `${head} Thị Trưởng ${p.playerName ?? ''} lộ diện (phiếu x2).`
        : `${head} Mayor ${p.playerName ?? ''} revealed (2x vote).`;
    case 'DAY_EXECUTION':
      return lang === 'vi'
        ? `${head} Dân làng treo cổ ${p.playerName ?? ''}${roleTag}.`
        : `${head} Town executed ${p.playerName ?? ''}${roleTag}.`;
    case 'VOTE_TIE':
      return lang === 'vi'
        ? `${head} Kết quả bỏ phiếu bị hòa.`
        : `${head} Voting ended in a tie.`;
    case 'HUNTER_SHOT':
      return lang === 'vi'
        ? `${head} Thợ Săn ${p.shooterName ?? ''} bắn hạ ${p.targetName ?? ''}${roleTag}.`
        : `${head} Hunter ${p.shooterName ?? ''} shot ${p.targetName ?? ''}${roleTag}.`;
    case 'GAME_FINISHED':
      return lang === 'vi'
        ? `${head} Kết thúc ván: ${formatWinner(String(p.winner || 'village') as WinnerTeam, 'vi')}`
        : `${head} Game finished: ${formatWinner(String(p.winner || 'village') as WinnerTeam, 'en')}`;
    default: {
      const readable = Object.entries(p)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => (k === 'role' ? roleLabel || String(v) : k === 'cause' ? formatDeathCause(String(v) as DeathCause, lang) : String(v)))
        .join(' • ');
      const niceType = ev.type.replace(/_/g, ' ').toLowerCase();
      return readable ? `${head} ${niceType}: ${readable}` : `${head} ${niceType}`;
    }
  }
}

export function formatAnnouncementText(
  key: string,
  params: Record<string, string | number | boolean>,
  lang: Language,
  customText?: string
): string {
  if (customText) return customText;
  const p = params || {};
  const roleLabel =
    p.role && p.role !== 'hidden'
      ? ROLE_REGISTRY[String(p.role) as RoleId]?.name[lang] ?? String(p.role)
      : '';
  const roleStr = roleLabel ? ` (${roleLabel})` : '';

  if (lang === 'vi') {
    switch (key) {
      case 'ann_roles_assigned':
        return `Trăng máu đã lên! Đã chia vai trò bí mật cho ${p.playerCount} người chơi.`;
      case 'ann_night_begins':
        return `Đêm thứ ${p.round} bắt đầu. Cả làng chìm vào giấc ngủ...`;
      case 'ann_dawn_peaceful':
        return `Bình minh Ngày ${p.round}: Một đêm bình yên, không có ai thiệt mạng!`;
      case 'ann_dawn_death':
        return `Bình minh: ${p.playerName} đã tử vong (${formatDeathCause(String(p.cause) as DeathCause, 'vi')})${roleStr}.`;
      case 'ann_mayor_revealed':
        return `${p.playerName} công khai thân phận Thị Trưởng (phiếu bầu x2)!`;
      case 'ann_discussion_begins':
        return `Hội đồng Ngày ${p.round} mở màn thảo luận. Hãy truy tìm Ma Sói!`;
      case 'ann_voting_begins':
        return `Giờ bỏ phiếu Ngày ${p.round} bắt đầu!`;
      case 'ann_day_eliminated':
        return `Dân làng đã bỏ phiếu loại ${p.playerName}${roleStr}.`;
      case 'ann_vote_no_elimination':
        return `Không có đủ phiếu kết án — hôm nay không ai bị loại.`;
      case 'ann_vote_tie_revote':
        return `Hòa phiếu giữa ${p.count} người! Tiến hành bỏ phiếu lại.`;
      case 'ann_vote_tie_no_elim':
        return `Hòa phiếu — theo luật phòng hôm nay không ai bị treo cổ.`;
      case 'ann_vote_tie_moderator':
        return `Hòa phiếu! Chờ Quản Trò đưa ra phán quyết cuối cùng.`;
      case 'ann_hunter_triggered':
        return `Thợ Săn ${p.playerName} ngã xuống và đang nhắm phát súng cuối cùng!`;
      case 'ann_hunter_shot_fired':
        return `Thợ Săn ${p.shooterName} nổ súng hạ gục ${p.targetName}${roleStr}!`;
      case 'ann_hunter_held_fire':
        return `Thợ Săn ${p.shooterName} quyết định không bắn ai.`;
      case 'ann_hunter_target_protected':
        return `Thợ Săn ${p.shooterName} bắn ${p.targetName}, nhưng khiên Bảo Vệ đã chắn đạn!`;
      case 'ann_elder_curse':
        return `Già Làng ${p.playerName} bị giết oan — phép thuật dân làng bị phong ấn!`;
      case 'ann_player_forfeit':
        return `${p.playerName} rời trận do mất kết nối quá thời gian quy định.`;
      case 'win_village_wolves_eliminated':
        return `Tất cả Ma Sói và Sát Nhân đã bị tiêu diệt. Phe Dân Làng chiến thắng!`;
      case 'win_werewolf_parity':
        return `Số Ma Sói đã ngang bằng số dân còn lại. Phe Ma Sói thắng!`;
      case 'win_lovers_survive':
        return `Cặp Đôi khác phe là hai người sống sót cuối cùng!`;
      case 'win_jester_executed':
        return `Thằng Ngố đã bị treo cổ và giành chiến thắng đơn độc!`;
      case 'win_serial_killer':
        return `Sát Nhân Hàng Loạt đã thâu tóm toàn bộ ngôi làng!`;
      case 'win_white_werewolf':
        return `Sói Trắng trở thành kẻ săn mồi cuối cùng!`;
      case 'win_draw_all_dead':
        return `Cả làng không còn ai sống sót — ván đấu hòa!`;
      default:
        return key;
    }
  }

  switch (key) {
    case 'ann_roles_assigned':
      return `The Blood Moon rises! Secret roles assigned to ${p.playerCount} players.`;
    case 'ann_night_begins':
      return `Night ${p.round} falls over the village. Everyone closes their eyes...`;
    case 'ann_dawn_peaceful':
      return `Dawn of Day ${p.round}: A peaceful night—no one died!`;
    case 'ann_dawn_death':
      return `Dawn tragedy: ${p.playerName} perished (${formatDeathCause(String(p.cause) as DeathCause, 'en')})${roleStr}.`;
    case 'ann_mayor_revealed':
      return `${p.playerName} stands revealed as the Mayor (2x vote weight)!`;
    case 'ann_discussion_begins':
      return `Day ${p.round} Council begins! Share evidence and debate suspects.`;
    case 'ann_voting_begins':
      return `Day ${p.round} Voting has opened!`;
    case 'ann_day_eliminated':
      return `The town voted to execute ${p.playerName}${roleStr}.`;
    case 'ann_vote_no_elimination':
      return `No majority reached—nobody was eliminated today.`;
    case 'ann_vote_tie_revote':
      return `Vote tied between ${p.count} suspects! A revote begins now.`;
    case 'ann_vote_tie_no_elim':
      return `Vote ended in a tie—nobody was eliminated.`;
    case 'ann_vote_tie_moderator':
      return `Vote tied! Waiting for the Human Moderator to break the tie.`;
    case 'ann_hunter_triggered':
      return `Hunter ${p.playerName} fell and draws their pistol for one final shot!`;
    case 'ann_hunter_shot_fired':
      return `Hunter ${p.shooterName} shot ${p.targetName}${roleStr}!`;
    case 'ann_hunter_held_fire':
      return `Hunter ${p.shooterName} held their fire.`;
    case 'ann_hunter_target_protected':
      return `Hunter ${p.shooterName} shot ${p.targetName}, but protection deflected the shot!`;
    case 'ann_elder_curse':
      return `Elder ${p.playerName} was slain by the town—village powers are disabled!`;
    case 'ann_player_forfeit':
      return `${p.playerName} forfeited due to prolonged disconnection.`;
    case 'win_village_wolves_eliminated':
      return `All Werewolves and killers are eliminated. The Village wins!`;
    case 'win_werewolf_parity':
      return `Werewolves equal or outnumber the remaining townsfolk. Werewolves win!`;
    case 'win_lovers_survive':
      return `The cross-team Lovers are the final two survivors!`;
    case 'win_jester_executed':
      return `The Jester fooled the town into executing them and wins solo!`;
    case 'win_serial_killer':
      return `The Serial Killer outlasted everyone and wins solo!`;
    case 'win_white_werewolf':
      return `The White Werewolf betrayed the pack and claims solo victory!`;
    case 'win_draw_all_dead':
      return `No survivors remain—the match ends in a draw!`;
    default:
      return key;
  }
}
