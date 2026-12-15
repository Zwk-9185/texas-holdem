import { describe, expect, it } from 'vitest';
import type { Card, Suit } from '../src';
import { simulate, texas, tx, SYSTEM_SEAT } from '../src';

const { scoreHand, handName, bestFive } = tx;

let nextId = 5000;
const c = (spec: string): Card => {
  const suit = spec[0] as Suit;
  const r = spec.slice(1);
  const rank = ({ J: 11, Q: 12, K: 13, A: 14, T: 10 } as Record<string, number>)[r] ?? Number(r);
  return { id: nextId++, suit, rank };
};
const hand = (s: string) => s.split(' ').map(c);
const name = (s: string) => handName(scoreHand(hand(s)));

describe('德州牌力评估', () => {
  it('识别各类牌型', () => {
    expect(name('SA SK SQ SJ ST C2 D3')).toBe('皇家同花顺');
    expect(name('S9 S8 S7 S6 S5 C2 D3')).toBe('同花顺');
    expect(name('SA CA DA HA S5 C2 D3')).toBe('四条');
    expect(name('SA CA DA H5 S5 C2 D3')).toBe('葫芦');
    expect(name('S2 S8 S7 S6 SJ C2 D3')).toBe('同花');
    expect(name('SA C2 D3 H4 S5 C9 DJ')).toBe('顺子');
    expect(name('SA CA DA H4 S5 C9 DJ')).toBe('三条');
    expect(name('SA CA D4 H4 S5 C9 DJ')).toBe('两对');
    expect(name('SA CA D4 H3 S5 C9 DJ')).toBe('一对');
    expect(name('SA CQ D4 H3 S5 C9 DJ')).toBe('高牌');
  });

  it('比较大小与踢脚', () => {
    expect(scoreHand(hand('SA CA D9 H4 S5'))).toBeGreaterThan(scoreHand(hand('SK CK DQ HJ S9')));
    expect(scoreHand(hand('SA CA DK H4 S5'))).toBeGreaterThan(scoreHand(hand('HA DA DQ HJ S9')));
    expect(scoreHand(hand('S6 C5 D4 H3 S2'))).toBeGreaterThan(scoreHand(hand('SA C5 D4 H3 S2')));
    // 同花与三条共存取同花；（8 张时）同花与葫芦共存取葫芦
    expect(name('SA SK S9 S5 S2 CA DA')).toBe('同花');
    expect(name('SA SK S9 S5 S2 CA DA H9')).toBe('葫芦');
  });

  it('bestFive 返回构成牌型的五张', () => {
    const { cards, score } = bestFive(hand('SA CA DA H5 S5 C2 D3'));
    expect(cards).toHaveLength(5);
    expect(handName(score)).toBe('葫芦');
  });
});

describe('德州下注流程', () => {
  const players = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ name: `P${i}`, isBot: true }));
  const advanceSystem = (state: ReturnType<typeof texas.setup>) => {
    const auto = texas.autoAdvance!(state);
    if (!auto) throw new Error('没有可推进的系统动作');
    return texas.apply(state, SYSTEM_SEAT, auto.action);
  };
  const finishRunout = (state: ReturnType<typeof texas.setup>) => {
    let next = state;
    let guard = 0;
    while (next.phase === 'runout' && guard++ < 8) next = advanceSystem(next);
    return next;
  };

  it('盲注与行动顺序（3 人）', () => {
    const s = texas.setup({ players: players(3), options: texas.defaultOptions, seed: 11 });
    expect(s.players[s.sbSeat].bet).toBe(10);
    expect(s.players[s.bbSeat].bet).toBe(20);
    expect(s.turn).toBe((s.bbSeat + 1) % 3);
    expect(s.turn).toBe(s.dealer);
  });

  it('单挑时庄家是小盲并先行动', () => {
    const s = texas.setup({ players: players(2), options: texas.defaultOptions, seed: 5 });
    expect(s.sbSeat).toBe(s.dealer);
    expect(s.turn).toBe(s.dealer);
  });

  it('其余人弃牌时直接赢下底池', () => {
    let s = texas.setup({ players: players(3), options: texas.defaultOptions, seed: 2 });
    s = texas.apply(s, s.turn, { type: 'fold' });
    s = texas.apply(s, s.turn, { type: 'fold' });
    expect(s.phase).toBe('handOver');
    expect(s.result!.showdown).toBe(false);
    const total = s.players.reduce((a: number, p: { stack: number }) => a + p.stack, 0);
    expect(total).toBe(6000);
  });

  it('全下形成边池，筹码守恒', () => {
    let s = texas.setup({
      players: players(3),
      options: { startingStack: 1000, bigBlind: 20, blindUp: 0 },
      seed: 21,
    });
    // 人为制造不同筹码量
    s.players[0].stack = 100;
    s.players[1].stack = 500;
    s.players[2].stack = 2000;
    const before = s.players.reduce((a: number, p: any) => a + p.stack + p.bet, 0);
    let guard = 0;
    while (s.phase === 'betting' && guard++ < 20) s = texas.apply(s, s.turn, { type: 'allin' });
    s = finishRunout(s);
    expect(s.phase === 'handOver' || s.phase === 'gameOver').toBe(true);
    const after = s.players.reduce((a: number, p: any) => a + p.stack, 0);
    expect(after).toBe(before);
    // 只有 100 筹码的玩家最多赢回 3 × 100
    expect(s.result!.won[0]).toBeLessThanOrEqual(300);
    expect(s.result!.pots.reduce((a: number, p: { amount: number }) => a + p.amount, 0)).toBe(
      before,
    );
  });

  it('主动离桌弃牌并保持空位，当前手结算且筹码守恒', () => {
    let s = texas.setup({ players: players(3), options: texas.defaultOptions, seed: 27 });
    const leaver = s.turn;
    s = texas.leaveSeat!(s, leaver);
    expect(s.players[leaver].out).toBe(true);
    expect(s.players[leaver].folded).toBe(true);
    const total = s.players.reduce((sum, p) => sum + p.stack + p.total, 0);
    let guard = 0;
    while (s.phase === 'betting' && guard++ < 20) {
      const p = s.players[s.turn];
      s = texas.apply(s, s.turn, { type: p.bet < s.currentBet ? 'call' : 'check' });
    }
    expect(s.phase).toBe('handOver');
    expect(s.players.reduce((sum, p) => sum + p.stack, 0)).toBe(total);
    s.ready = s.ready.map((_, seat) => seat === leaver);
    for (let seat = 0; seat < s.players.length; seat++) {
      if (!s.players[seat].out) s = texas.apply(s, seat, { type: 'ready' });
    }
    expect(s.handNo).toBe(2);
    expect(s.players[leaver].hole).toHaveLength(0);
    expect(s.players[leaver].bet).toBe(0);
  });

  it('离桌的全下玩家保留本手摊牌资格但不参加下一手', () => {
    let s = texas.setup({ players: players(3), options: texas.defaultOptions, seed: 31 });
    const leaver = s.turn;
    const p = s.players[leaver];
    p.total += p.stack;
    p.bet += p.stack;
    p.stack = 0;
    p.allIn = true;
    s.currentBet = p.bet;
    s = texas.leaveSeat!(s, leaver);
    let guard = 0;
    while (s.phase === 'betting' && guard++ < 10) {
      const actor = s.players[s.turn];
      s = texas.apply(s, s.turn, { type: actor.bet < s.currentBet ? 'call' : 'check' });
    }
    s = finishRunout(s);
    expect(s.players[leaver].out).toBe(true);
    expect(s.players[leaver].folded).toBe(false);
    expect(s.phase).toBe('gameOver');
    expect(s.result?.shown.some((hand) => hand.seat === leaver)).toBe(true);
    expect(s.players.reduce((sum, player) => sum + player.stack, 0)).toBe(6000);
  });

  it('跑马中非全下离桌者弃牌，已投入筹码仍留在底池', () => {
    let s = texas.setup({ players: players(3), options: texas.defaultOptions, seed: 33 });
    const chipsBefore = s.players.reduce((sum, player) => sum + player.stack + player.total, 0);
    const leaver = s.turn;
    const p = s.players[leaver];
    p.total += p.stack;
    p.bet += p.stack;
    p.stack = 0;
    p.allIn = false;
    s.players.forEach((player, seat) => { if (seat !== leaver) player.allIn = true; });
    s.phase = 'runout';
    s.street = 'runout';
    s.runoutStage = 'flop';
    const invested = p.total;
    const potBefore = s.pot;
    s = texas.leaveSeat!(s, leaver);
    expect(s.players[leaver].folded).toBe(true);
    expect(s.players[leaver].total).toBe(invested);
    expect(s.pot).toBe(potBefore);
    s = finishRunout(s);
    expect(s.result?.shown.some((hand) => hand.seat === leaver)).toBe(false);
    expect(s.players.reduce((sum, player) => sum + player.stack, 0)).toBe(chipsBefore);
  });

  it('回来时不改变其他人的准备状态，等全员准备才推进', () => {
    let s = texas.setup({ players: players(3), options: texas.defaultOptions, seed: 32 });
    s.phase = 'handOver';
    s.handNo = 1;
    s.ready = [false, false, false];
    const away = 2;
    s.players[away].sittingOut = true;
    s.ready[away] = true;
    s = texas.returnSeat!(s, away);
    expect(s.players[away].sittingOut).toBe(false);
    expect(s.ready).toEqual([false, false, false]);
    expect(s.handNo).toBe(1);
    s = texas.apply(s, 0, { type: 'ready' });
    expect(s.ready).toEqual([true, false, false]);
    expect(s.handNo).toBe(1);
    s = texas.apply(s, 1, { type: 'ready' });
    expect(s.ready).toEqual([true, true, false]);
    expect(s.handNo).toBe(1);
    s = texas.apply(s, away, { type: 'ready' });
    expect(s.handNo).toBe(2);
    expect(s.players[away].hole).toHaveLength(2);
  });

  it('只剩一名活跃玩家时等待暂离者回来，不虚增手数', () => {
    let s = texas.setup({ players: players(2), options: texas.defaultOptions, seed: 33 });
    const away = s.turn;
    s = texas.leaveSeat!(s, away, 'away');
    let guard = 0;
    while (s.phase === 'betting' && guard++ < 20) {
      const p = s.players[s.turn];
      s = texas.apply(s, s.turn, { type: p.bet < s.currentBet ? 'call' : 'check' });
    }
    const active = s.players.findIndex((p) => !p.sittingOut && !p.out);
    s = texas.apply(s, active, { type: 'ready' });
    expect(s.phase).toBe('handOver');
    expect(s.handNo).toBe(1);
    s = texas.returnSeat!(s, away);
    expect(s.handNo).toBe(2);
    expect(s.players[away].hole).toHaveLength(2);
  });

  it('setup 时暂离座位不发牌、不收盲注', () => {
    const s = texas.setup({ players: [{ name: '在座', isBot: false }, { name: '暂离', isBot: false, away: true }], options: texas.defaultOptions, seed: 34 });
    const away = s.players[1];
    expect(away.sittingOut).toBe(true);
    expect(away.hole).toHaveLength(0);
    expect(away.bet).toBe(0);
    expect(s.handNo).toBe(0);
    expect(s.phase).toBe('handOver');
    s.ready[0] = true;
    const resumed = texas.returnSeat!(s, 1);
    expect(resumed.handNo).toBe(1);
    expect(resumed.players[1].hole).toHaveLength(2);
  });

  it('全下后公开底牌并逐街跑马，最终结算守恒', () => {
    let s = texas.setup({ players: players(3), options: { startingStack: 1000, bigBlind: 20, blindUp: 0 }, seed: 61 });
    s.players.forEach((p) => { p.stack = 100; });
    const chipsBefore = s.players.reduce((sum, p) => sum + p.stack + p.bet, 0);
    let guard = 0;
    while (s.phase === 'betting' && guard++ < 10) s = texas.apply(s, s.turn, { type: 'allin' });
    expect(s.phase).toBe('runout');
    expect(texas.view(s, 0).players.filter((p) => p.inHand).every((p) => p.hole?.length === 2)).toBe(true);
    expect(s.board).toHaveLength(0);
    s = advanceSystem(s);
    expect(s.phase).toBe('runout');
    expect(s.board).toHaveLength(3);
    s = advanceSystem(s);
    expect(s.board).toHaveLength(4);
    s = advanceSystem(s);
    expect(s.board).toHaveLength(5);
    s = advanceSystem(s);
    expect(s.phase === 'handOver' || s.phase === 'gameOver').toBe(true);
    expect(s.players.reduce((sum, p) => sum + p.stack, 0)).toBe(chipsBefore);
  });

  it('手牌结束后系统自动下一手，少于两名可参与者不推进', () => {
    let s = texas.setup({ players: players(3), options: texas.defaultOptions, seed: 62 });
    while (s.phase === 'betting') s = texas.apply(s, s.turn, { type: s.players[s.turn].bet < s.currentBet ? 'call' : 'check' });
    expect(s.phase).toBe('handOver');
    expect(texas.autoAdvance!(s)?.delayMs).toBe(6000);
    s = advanceSystem(s);
    expect(s.handNo).toBe(2);
    s.players.forEach((p, seat) => { if (seat > 0) p.out = true; });
    s.phase = 'handOver';
    expect(texas.autoAdvance!(s)).toBeNull();
  });

  it('真人在手牌间补码并恢复参与，进行中的手牌禁止补码', () => {
    let s = texas.setup({ players: [{ name: '真人', isBot: false }, { name: '电脑', isBot: true }], options: texas.defaultOptions, seed: 63 });
    expect(texas.validate(s, 0, { type: 'rebuy' })).not.toBeNull();
    s.phase = 'handOver';
    s.players[0].stack = 0;
    s.players[0].out = true;
    expect(texas.validate(s, 0, { type: 'rebuy' })).toBeNull();
    s = texas.apply(s, 0, { type: 'rebuy' });
    expect(s.players[0].stack).toBe(s.options.startingStack);
    expect(s.players[0].out).toBe(false);
    expect(s.players[0].sittingOut).toBe(false);
  });

  it('gameOver 时真人可补码，恢复 handOver 且从淘汰名次移除', () => {
    let s = texas.setup({ players: [{ name: '真人', isBot: false }, { name: '电脑', isBot: true }], options: texas.defaultOptions, seed: 64 });
    s.phase = 'gameOver';
    s.players[0].stack = 0;
    s.players[0].out = true;
    s.players[1].stack = 4000;
    s.eliminated.push(0);
    expect(texas.validate(s, 0, { type: 'rebuy' })).toBeNull();
    expect(texas.view(s, 0).players[0].canRebuy).toBe(true);
    s = texas.apply(s, 0, { type: 'rebuy' });
    expect(s.phase).toBe('handOver');
    expect(s.players[0].stack).toBe(s.options.startingStack);
    expect(s.players[0].out).toBe(false);
    expect(s.eliminated).not.toContain(0);
    expect(texas.isOver(s)).toBe(false);
  });

  it('10 人开局并推进到一手结束', () => {
    let s = texas.setup({ players: players(10), options: texas.defaultOptions, seed: 41 });
    expect(s.players).toHaveLength(10);
    let guard = 0;
    while (s.phase === 'betting' && guard++ < 100) {
      const p = s.players[s.turn];
      s = texas.apply(s, s.turn, { type: p.bet < s.currentBet ? 'call' : 'check' });
    }
    expect(s.phase).toBe('handOver');
    expect(s.result?.showdown).toBe(true);
    expect(s.players.reduce((sum, p) => sum + p.stack, 0)).toBe(20000);
  });

  it('加注规则：最小加注额', () => {
    const s = texas.setup({ players: players(3), options: texas.defaultOptions, seed: 8 });
    expect(texas.validate(s, s.turn, { type: 'raise', to: 30 })).not.toBeNull();
    expect(texas.validate(s, s.turn, { type: 'raise', to: 40 })).toBeNull();
    expect(texas.validate(s, s.turn, { type: 'check' })).not.toBeNull();
  });

  it('电脑对战可以打到决出胜者，筹码总数守恒', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const n = 2 + (seed % 5);
      const { state } = simulate(
        texas,
        n,
        { startingStack: 1000, bigBlind: 20, blindUp: 5 },
        seed,
        40000,
      );
      expect(state.phase).toBe('gameOver');
      const total = state.players.reduce((a: number, p: { stack: number }) => a + p.stack, 0);
      expect(total).toBe(1000 * n);
      expect(state.players.filter((p: { out: boolean }) => !p.out)).toHaveLength(1);
    }
  });
});
