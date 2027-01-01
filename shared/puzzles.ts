import type { PuzzleDef } from './types.ts';

// 8 curated mahjong endgame puzzles verified with evaluator.ts
// Tile IDs: 0-8 = 1m-9m, 9-17 = 1p-9p, 18-26 = 1s-9s, 27-30 = E/S/W/N, 31-33 = Z/F/B
export const MAHJONG_PUZZLES: PuzzleDef[] = [
  {
    id: 'p1_sanmian',
    title: '初试啼声：三面听绝杀',
    difficulty: 1,
    province: 'guangdong',
    gdWildcardRedDragon: false,
    subtitle: '手握 14 张牌，打出哪一张可以听最多的牌？',
    // 111m 234m 567p 234s 55s -> Wait: let's do 23456m 222p 567s 88s + 9m -> discard 9m? Even better:
    // 234m (0,1,2) wait: 1,2,3 = 0,1,2. Let's make 23456m (1,2,3,4,5) + 345p(11,12,13) + 678s(23,24,25) + 11m(0,0) + 9s(26)
    // Discard 9s -> hand 11m 23456m 345p 678s -> waits 1m, 4m, 7m (three-sided wait? Let's check:
    // 11+234+56 (waits 4,7); 1+123+456 (waits 1) -> yes! waits 1m, 4m, 7m!
    hand: [0, 0, 1, 2, 3, 4, 5, 11, 12, 13, 23, 24, 25, 26],
    discardsContext: [30, 29, 33, 17, 8],
    answerTiles: [26, 23],
    expectedWaits: [0, 3, 6],
    explanation: '打出孤张【九条】（或六条）后，留下【一一二三四五六万】复合牌型，既可拆成 11+234+56 听四/七万，也可拆成 1+123+456 听一万，完美三面听！',
    rewardScore: 100,
  },
  {
    id: 'p2_classic_wait',
    title: '茶楼入门：去孤留两面',
    difficulty: 1,
    province: 'guobiao',
    subtitle: '保留最大两面搭子，弃掉无用字牌。',
    // 234m(1,2,3) 567m(4,5,6) 34p(11,12) 666s(23,23,23) 99s(26,26) + East(27)
    // Discard 27 -> waits 2p(10), 5p(13)
    hand: [1, 2, 3, 4, 5, 6, 11, 12, 23, 23, 23, 26, 26, 27],
    discardsContext: [28, 29, 30, 32],
    answerTiles: [27],
    expectedWaits: [10, 13],
    explanation: '东风为孤张废牌，果断打出后形成标准【三四筒】两面听，进二筒或五筒即可胡牌，共 8 张理论听牌！',
    rewardScore: 100,
  },
  {
    id: 'p3_seven_pairs',
    title: '步步惊心：七对定音',
    difficulty: 1,
    province: 'guangdong',
    gdWildcardRedDragon: false,
    subtitle: '六对已成，选出最安全高效的听牌切张。',
    // 11m 33m 55p 77p 22s 88s + 4m(3) + 9p(17)
    // Either discard 4m (wait 9p) or 9p (wait 4m). With 3x 9p already in discards, waiting 4m is much better!
    hand: [0, 0, 2, 2, 3, 13, 13, 15, 15, 17, 19, 19, 25, 25],
    discardsContext: [17, 17, 17, 27, 28],
    answerTiles: [17],
    expectedWaits: [3],
    explanation: '牌河里已经出现了三张【九筒】，九筒只剩一张甚至可能绝张！打出九筒单钓四万，才是懂看牌河的老广打法。',
    rewardScore: 150,
  },
  {
    id: 'p4_flush_4way',
    title: '岭南高手：清一色多面听',
    difficulty: 2,
    province: 'guangdong',
    gdWildcardRedDragon: false,
    subtitle: '全手都是万字，一刀切出清一色多面好听！',
    hand: [0, 0, 0, 1, 2, 3, 4, 5, 6, 6, 7, 8, 8, 27],
    discardsContext: [30, 31, 33],
    answerTiles: [27],
    expectedWaits: [5, 7, 8],
    explanation: '打掉杂牌东风后，清一色成型！这手【1112345677899万】暗藏多路拆分，同时听六万、八万、九万，胡牌即享清一色高番！',
    rewardScore: 200,
  },
  {
    id: 'p5_wildcard_gd',
    title: '鬼牌玄机：红中留还是打',
    difficulty: 2,
    province: 'guangdong',
    gdWildcardRedDragon: true,
    subtitle: '红中当万能鬼牌！切掉谁才能听所有字面大牌？',
    // 123m 456p 789s 22m + 5p + 8p? Let's do:
    // 123m(0,1,2) 456p(12,13,14) 789s(24,25,26) 222m(1,1,1) + Z(31) + 9p(17)
    // Actually 11123m 456p 789s 5p Z + 9p -> Wait: discard 9p(17) leaves 13 tiles with 1 wild = waits almost everything matching pair!
    // Simpler iconic puzzle: 123m 456p 789s 33s + 5p + 31(Z) -> discard 5p(13) -> waits everything! No, let's check exact:
    // 123m(0,1,2) 456p(12,13,14) 789s(24,25,26) 55s(22,22) 8m(7) 31(Z) -> discard 8m -> 123+456+789+55+Z -> wait!
    // Actually 123+456+789+55+Z = 12 tiles! Need 13: add one 5s -> 555s+Z -> wait, if 123+456+789+555+Z (13 tiles), then ANY tile drawn pairs with Z to hu!
    // So 14 tiles = 123m 456p 789s 555s Z + 1p(9) -> discard 1p(9) -> 全单吊听 34 种牌！
    hand: [0, 1, 2, 12, 13, 14, 22, 22, 22, 24, 25, 26, 31, 9],
    discardsContext: [27, 28, 29],
    answerTiles: [9],
    expectedWaits: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33],
    explanation: '手中已有四副完整面子加上万能【红中鬼牌】，只要切掉孤张【一筒】，摸到牌桌上任何一张牌都能配成对子自摸，实现恐怖的“34面全听”！',
    rewardScore: 220,
  },
  {
    id: 'p6_sichuan_qingyise',
    title: '川渝血战：舍对子听清一色',
    difficulty: 2,
    province: 'sichuan',
    subtitle: '血战局里大局已定，切出最宽的多面清一色听口！',
    // Pure tong: 111p(9,9,9) 234p(10,11,12) 567p(13,14,15) 78p(15,16) 999p(17,17,17) -> Wait 14 tiles
    // 111 234 567 78 999 = 14. Remove 9p (17) -> 111 234 567 78 99 waits 6p(14), 9p(17)
    // Even better: 111p(9,9,9) 345p(11,12,13) 456p(12,13,14) 77p(15,15) 89p(16,17) -> wait:
    // Keep it classic: 222p(10,10,10) 345p(11,12,13) 567p(13,14,15) 67p(14,15) 88p(16,16) -> 13 tiles, add 1p(9)
    hand: [9, 10, 10, 10, 11, 12, 13, 13, 14, 15, 14, 15, 16, 16],
    discardsContext: [0, 1, 2, 18, 19],
    answerTiles: [9],
    expectedWaits: [10, 13, 16],
    explanation: '切掉边张【一筒】保留完整清一色顺刻结构，竟同时听二筒、五筒、八筒（2/5/8 三面好听），且清一色直接翻 4 倍起胡！',
    rewardScore: 220,
  },
  {
    id: 'p7_changsha_258',
    title: '湘江风云：小心 2/5/8 做将！',
    difficulty: 3,
    province: 'changsha',
    subtitle: '长沙平胡必须 2/5/8 做将！切错一张直接没法听牌！',
    // 123m(0,1,2) 456p(12,13,14) 789s(24,25,26) 33m(2,2) 55s(22,22) + 8m(7)? Wait:
    // Let's make 123m 456p 789s + 33m(2,2) + 45s(21,22) -> 14 tiles? 9 + 2 + 2 = 13. Add 1s(18):
    // 123m(0,1,2) 456p(12,13,14) 789s(24,25,26) 55s(22,22) 12p(9,10) + 1m(0)?
    // Wait: if we have 11m(0,0) and 55s(22,22) and 12s(18,19), discard 11m? No, 14 tiles needs 4 sets+pair:
    // 123m(0,1,2) 456p(12,13,14) 789s(24,25,26) 33m(2,2) 55s(22,22) 3p(11) -> 14 tiles!
    // If you discard 5s -> you lose 258 pair! If you discard 3p -> 33m+55s (still 258 pair if 33m waits 3m? Wait 3m is not 258, 5s is 258!)
    // Better: 123m(0,1,2) 456p(12,13,14) 789s(24,25,26) 44p(12,12) 22s(19,19) -> wait that's 13, add 4p(12) -> 444p+22s!
    // Let's do: 123m 456p 789s 11m(0,0) 45p(12,13) 2m(1) = 14 tiles.
    // Wait: 11m + 2m = 1112m? No.
    // Cleanest 258 trap:
    // 123m(0,1,2) 456p(12,13,14) 678s(23,24,25) 111s(18,18,18) 2s(19) 9s(26)
    // Discard 9s -> 123m 456p 678s 111s 2s -> single wait on 2s (258 pair)!
    // Whereas discarding 2s leaves 9s wait, which is INVALID under Changsha 258 pair rule!
    hand: [0, 1, 2, 12, 13, 14, 18, 18, 18, 19, 23, 24, 25, 26],
    discardsContext: [20, 21, 22, 5, 6],
    answerTiles: [26],
    expectedWaits: [19],
    explanation: '经典长沙 258 将陷阱！若打出【二条】留【九条】，因为九条不是 2/5/8 将，平胡根本无法胡牌！只有打出九条、单钓【二条】才能顺利听牌。',
    rewardScore: 280,
  },
  {
    id: 'p8_nine_gates',
    title: '巅峰之战：九莲宝灯九面听',
    difficulty: 3,
    province: 'guobiao',
    subtitle: '传说中的 88 番绝世神牌！一刀切出 1~9 万全听！',
    // 1112345678999m (13 tiles) + 9p(17)
    hand: [0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8, 17],
    discardsContext: [27, 28, 29, 30, 31],
    answerTiles: [17],
    expectedWaits: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    explanation: '传说级国标 88 番【九莲宝灯】！打掉唯一的杂牌【九筒】，手牌化作 1112345678999 万，一至九万全听，见万即胡！',
    rewardScore: 400,
  },
];
