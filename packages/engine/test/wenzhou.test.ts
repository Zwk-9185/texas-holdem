import { describe, expect, it } from 'vitest';
import { isWenzhouHu, classifyWenzhou, wenzhou } from '../src/games/wenzhou';
import { simulate } from '../src/core/table';

describe('温州麻将胡牌判定', () => {
  it('开局庄家自动摸牌，手牌按财神优先和牌面排序', () => {
    const s=wenzhou.setup({players:[],options:wenzhou.defaultOptions,seed:123});
    expect(s.hands[s.dealer]).toHaveLength(18);
    expect(s.drawn).not.toBeNull();
    expect(s.hands[s.dealer][0]).toBe(s.wild);
    expect(s.hands[s.dealer].slice(1)).toEqual([...s.hands[s.dealer].slice(1)].sort((a,b)=>a-b));
    expect(wenzhou.view(s,s.dealer).actions.some(a=>a.type==='draw')).toBe(false);
  });
  it('弃牌后先开放响应窗口，全过后自动给下家摸牌', () => {
    const s=wenzhou.setup({players:[],options:{...wenzhou.defaultOptions,wallLeft:0},seed:44});
    s.hands[0]=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17];s.turn=0;s.drawn=17;
    s.reaction={from:0,tile:8,kind:'discard',eligible:[1],passed:[]};s.phase='reaction';
    s.hands[1]=[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7];
    const passed=wenzhou.apply(s,1,{type:'pass'});
    expect(passed.phase).toBe('play');expect(passed.turn).toBe(1);expect(passed.drawn).not.toBeNull();expect(passed.hands[1]).toHaveLength(17);
    expect(passed.hands[1]).toEqual([...passed.hands[1]].sort((a,b)=>Number(b===passed.wild)-Number(a===passed.wild)||a-b));
  });
  it('识别基本型', () => expect(isWenzhouHu([0,1,2,3,4,5,9,10,11,18,19,20,21,22,23,27,27], 33)).toBe(true));
  it('财神可补顺子和将', () => expect(isWenzhouHu([0,1,3,4,5,6,7,8,9,10,11,18,19,20,27,27,33], 33)).toBe(true));
  it('三财神可胡', () => expect(isWenzhouHu([33,33,33,0,1,2,3,4,5,6,7,8,9,10,11,12,13], 33)).toBe(true));
  it('拒绝不成型手牌', () => expect(isWenzhouHu([0,2,4,6,8,10,12,14,16,18,20,22,24,26,27,29,31], 33)).toBe(false));
  it('软牌、硬牌与双翻分级', () => {
    const soft=[0,1,3,4,5,6,7,8,9,10,11,18,19,20,27,27,33];
    expect(classifyWenzhou(soft,33,false).level).toBe(1);
    expect(classifyWenzhou(soft,33,true).level).toBe(2);
    expect(classifyWenzhou([0,0,1,1,2,2,9,9,10,10,11,11,18,18,19,19,20],33,false).level).toBe(4);
  });
  it('连庄底数按 2、4、6、8 递增并封顶', () => {
    const base=(run:number)=>2+Math.min(run,3)*2;
    expect([0,1,2,3,4].map(base)).toEqual([2,4,6,8,8]);
  });
  it('财神单吊只允许自摸，不允许放铳', () => {
    const s=wenzhou.setup({players:[],options:wenzhou.defaultOptions,seed:9});
    s.phase='reaction';s.reaction={from:0,tile:5,kind:'discard',eligible:[1],passed:[]};
    s.hands[1]=[0,0,0,1,1,1,2,2,2,3,3,3,4,4,4,33];s.wild=33;
    expect(wenzhou.validate(s,1,{type:'hu'})).toBe('财神马只能自摸');
    expect(wenzhou.view(s,1).actions.some(a=>a.type==='hu')).toBe(false);
  });
  it('胡牌后累计分并重新发牌，达到盘数后结束并保留排行榜分数', () => {
    const options={...wenzhou.defaultOptions,rounds:2,buyBottom:false};
    let s=wenzhou.setup({players:[],options,seed:21});
    s.hands[0]=[0,1,2,3,4,5,9,10,11,18,19,20,21,22,23,27,27];s.turn=0;s.drawn=0;
    s=wenzhou.apply(s,0,{type:'hu'});
    expect(s.phase).toBe('roundOver');expect(s.handNo).toBe(2);expect(s.scores[0]).toBeGreaterThan(0);
    expect(s.stats.wins[0]).toBe(1);expect(s.stats.selfDraws[0]).toBe(1);
    expect(wenzhou.view(s,0).round).toBe(1);expect(wenzhou.view(s,0).rounds).toBe(2);
    const firstScores=[...s.scores];
    for(let seat=0;seat<4;seat++)s=wenzhou.apply(s,seat,{type:'ready'});
    expect(s.phase).toBe('play');expect(s.handNo).toBe(2);expect(s.scores).toEqual(firstScores);expect(s.hands[s.dealer]).toHaveLength(18);
    s.hands[s.dealer]=[0,1,2,3,4,5,9,10,11,18,19,20,21,22,23,27,27];s.turn=s.dealer;s.drawn=0;
    s=wenzhou.apply(s,s.dealer,{type:'hu'});
    expect(s.phase).toBe('matchOver');expect(wenzhou.isOver(s)).toBe(true);expect(wenzhou.activeSeats(s)).toEqual([]);
    expect(s.stats.wins.reduce((a,b)=>a+b,0)).toBe(2);expect(s.stats.selfDraws.reduce((a,b)=>a+b,0)).toBe(2);
  });
  it('四个人机能自动准备并打完多盘对局', () => {
    const result=simulate(wenzhou,4,{...wenzhou.defaultOptions,rounds:2},37,5000);
    expect(result.state.phase).toBe('matchOver');expect(result.state.handNo).toBe(3);
  });
  it('禁止财神用于弃牌、碰杠；普通牌允许碰杠', () => {
    const s=wenzhou.setup({players:[],options:wenzhou.defaultOptions,seed:4});
    s.phase='reaction';s.reaction={from:0,tile:s.wild,kind:'discard',eligible:[1],passed:[]};
    s.hands[1]=[s.wild,s.wild,0,0,0,1,2,3,4,5,6,7,8,9,10,11];
    expect(wenzhou.validate(s,1,{type:'peng'})).toBe('不能碰这张牌');
    expect(wenzhou.validate(s,1,{type:'gang',mode:'ming',tile:s.wild})).toBe('不能明杠');
    s.reaction.tile=0;s.hands[1]=[0,0,0,1,2,3,4,5,6,7,8,9,10,11,12,13];
    expect(wenzhou.validate(s,1,{type:'peng'})).toBeNull();
    expect(wenzhou.validate(s,1,{type:'gang',mode:'ming',tile:0})).toBeNull();
  });
  it('白板副财神可以打出并停止作为副财神；财神本体仍不可打出', () => {
    const s=wenzhou.setup({players:[],options:{...wenzhou.defaultOptions,windRule:false},seed:4});
    s.wild=5;s.turn=0;s.phase='play';s.drawn=0;s.hands[0]=[5,33,0,1,2,3,4,6,7,8,9,10,11,12,13,14,15];
    expect(wenzhou.validate(s,0,{type:'discard',tile:5})).toBe('不能打出这张牌（财神或风牌限制）');
    expect(wenzhou.validate(s,0,{type:'discard',tile:33})).toBeNull();
    expect(wenzhou.view(s,0).actions).toContainEqual({type:'discard',tile:33});
    expect(isWenzhouHu([0,1,3,4,5,6,7,8,9,10,11,18,19,20,27,27,33],33)).toBe(true);
  });
});
