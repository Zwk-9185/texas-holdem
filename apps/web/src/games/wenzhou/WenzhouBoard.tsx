import { useState } from 'react';
import type { MouseEvent } from 'react';
import type { mj as MJ } from '@park/engine';
import { MahjongTile } from '../../components/MahjongTile';
import { Button, toast } from '../../components/ui';
import type { GameController } from '../../lib/controller';
import './wenzhou.css';

type Ctl = GameController<import('@park/engine').wz.WzView, import('@park/engine').wz.WzAction>;
type Action = import('@park/engine').wz.WzAction;
const honor = ['東', '南', '西', '北', '中', '發', '白'];
const num = '一二三四五六七八九';
function face(tile: number): Pick<MJ.Tile, 'id' | 'suit' | 'rank'> {
  return { id: tile, suit: tile < 9 ? 'wan' : tile < 18 ? 'tong' : 'tiao', rank: tile < 27 ? tile % 9 + 1 : 1 };
}
function Tile({ id, wild, small = false }: { id: number; wild?: number; small?: boolean }) {
  return <span className={`wz-tilewrap ${small ? 'is-small' : ''} ${id === wild ? 'is-wild' : ''}`}>
    <MahjongTile tile={id < 27 ? face(id) : undefined} honor={id >= 27 ? honor[id - 27] : undefined} w={small ? 'var(--wz-small)' : 'var(--wz-tile)'} />
    
    {id === wild && <i className="wz-wildmark">财</i>}
  </span>;
}
function actionName(a: Action) {
  if (a.type === 'ready') return '准备下一盘';
  if (a.type === 'draw') return '自动摸牌';
  if (a.type === 'hu') return '胡';
  if (a.type === 'pass') return '过';
  if (a.type === 'peng') return '碰';
  if (a.type === 'chi') return `吃 ${a.tiles.map((t) => `${num[t % 9]}${['萬','筒','條'][Math.floor(t / 9)]}`).join('、')}`;
  if (a.type === 'discard') return '出牌';
  return `${a.mode === 'an' ? '暗' : a.mode === 'bu' ? '补' : '明'}杠`;
}

export default function WenzhouBoard({ ctl }: { ctl: Ctl }) {
  const v = ctl.view;
  const [selected, setSelected] = useState<number | null>(null);
  if (!v) return null;
  const me = ctl.seat ?? 0;
  const at = (offset: number) => (me + offset + 4) % 4;
  const legalDiscard = new Set(v.actions.filter((a): a is Extract<Action, {type:'discard'}> => a.type === 'discard').map(a => a.tile));
  const melds = (seat: number) => v.melds.filter(m => m.seat === seat);
  const actions = v.actions.filter(a => a.type !== 'discard');
  const phaseEnded = v.phase === 'roundOver' || v.phase === 'matchOver';
  const otherHandCount = (seat: number) => Math.max(0, (seat === v.turn && v.drawn !== null ? 17 : 16) - melds(seat).reduce((n,m) => n + (m.type === 'chi' || m.type === 'peng' || m.type === 'ming' ? 3 : 4), 0));
  const seatView = (seat: number, place: string) => <section className={`wz-seat is-${place} ${seat === v.turn ? 'is-turn' : ''}`} key={seat}>
    <div className="wz-seathead"><strong>{ctl.players[seat]?.name ?? `玩家${seat + 1}`}</strong><span>{v.scores[seat]} 分{seat === v.dealer ? ' · 庄' : ''}{seat === v.turn ? ' · 行动中' : ''}</span></div>
    {seat !== me && <div className="wz-backs">{Array.from({length: otherHandCount(seat)}, (_,i) => <MahjongTile key={i} faceDown w="var(--wz-small)" />)}</div>}
    {melds(seat).length > 0 && <div className="wz-melds">{melds(seat).map((m,i)=><div className="wz-meld" key={i}>{m.tiles.map((t,j)=><Tile key={j} id={t} wild={v.wild} small />)}<small>{m.type === 'an' ? '暗杠' : m.type === 'bu' ? '补杠' : m.type === 'ming' ? '明杠' : m.type === 'peng' ? '碰' : '吃'}</small></div>)}</div>}
  </section>;
  const latest = v.discards.at(-1);
  return <main className="wz-board">
    <header className="wz-top"><div><b>温州麻将</b><span>财神牌桌</span></div><span>财神 <Tile id={v.wild} wild={v.wild} small /></span><span>牌墙余 {v.wall}</span></header>
    <div className="wz-stage">
      {seatView(at(2), 'top')}{seatView(at(3), 'left')}{seatView(at(1), 'right')}
      <section className="wz-center">
        <div className="wz-centerinfo"><span>庄家：{ctl.players[v.dealer]?.name ?? `玩家${v.dealer + 1}`}</span><span>{v.turn === me ? '轮到你' : `轮到 ${ctl.players[v.turn]?.name ?? '玩家'}`}</span><span>财神 <Tile id={v.wild} wild={v.wild} small /></span><span>牌墙 {v.wall} 张</span></div>
        <div className="wz-rivers">{v.discards.map((d,i)=><span className={`wz-discard ${i === v.discards.length - 1 ? 'is-latest' : ''}`} key={i}><Tile id={d.tile} wild={v.wild} small /><em>{ctl.players[d.seat]?.name?.slice(0,3) ?? `P${d.seat+1}`}</em></span>)}</div>
        {latest && <div className="wz-last">最近弃牌：{ctl.players[latest.seat]?.name ?? '玩家'} <Tile id={latest.tile} wild={v.wild} small /></div>}
      </section>
      {seatView(me, 'bottom')}
    </div>
    <div className="wz-ownmelds">{melds(me).map((m,i)=><div className="wz-meld" key={i}>{m.tiles.map((t,j)=><Tile key={j} id={t} wild={v.wild} small />)}<small>{m.type === 'an' ? '暗杠' : m.type === 'bu' ? '补杠' : m.type === 'ming' ? '明杠' : m.type === 'peng' ? '碰' : '吃'}</small></div>)}</div>
    <section className="wz-handarea"><div className="wz-handlabel">我的手牌 · {v.hand.length} 张{v.listening.length > 0 && <span>听牌：{v.listening.map(t => t >= 27 ? honor[t-27] : `${num[t%9]}${['萬','筒','條'][Math.floor(t/9)]}`).join('、')}</span>}</div>
      <div className="wz-hand">{v.hand.map((t,i)=>{const enabled=legalDiscard.has(t);const discard=()=>{if(enabled){ctl.act({type:'discard',tile:t});setSelected(null);}else toast('当前不能打出这张牌');};return <button type="button" key={`${t}-${i}`} className={`wz-handtile ${selected===i?'is-selected':''} ${!enabled?'is-disabled':''}`} aria-label={`打出${t>=27?honor[t-27]:`${num[t%9]}${['萬','筒','條'][Math.floor(t/9)]}`}`} onClick={(e: MouseEvent<HTMLButtonElement>)=>{ if(e.detail>1)return; if(!enabled){toast('当前不能打出这张牌');return;} if(selected===i) discard(); else setSelected(i); }} onDoubleClick={(e)=>{e.preventDefault();discard();}}><Tile id={t} wild={v.wild} /></button>})}</div>
    </section>
    <footer className="wz-controls">{actions.map((a,i)=><button key={`${a.type}-${i}`} className={a.type==='hu'?'is-hu':a.type==='ready'?'is-ready':''} onClick={()=>ctl.act(a)}>{actionName(a)}</button>)}{ctl.mode==='online'&&<button className="is-away" onClick={()=>ctl.leave('away')}>暂离</button>}{!actions.length && !phaseEnded && <span className="wz-status">{v.turn===me ? '选择可打出的牌' : `等待 ${ctl.players[v.turn]?.name ?? '玩家'} 行动`}</span>}</footer>
    {phaseEnded && <div className={`wz-result ${v.phase === 'roundOver' && v.actions.some(a => a.type === 'ready') ? 'is-ready' : ''}`} onClick={() => { const ready = v.actions.find(a => a.type === 'ready'); if (ready && v.phase !== 'matchOver') ctl.act(ready); }}><section><b>{v.phase==='matchOver'?'整圈结算清单':'本盘结算'}</b><p>{v.result || '流局'} · 第 {Math.min(v.round, v.rounds)}/{v.rounds} 盘</p><ol>{[...v.scores].map((score,seat)=>({score,seat})).sort((a,b)=>b.score-a.score).map(({score,seat})=><li key={seat}>{ctl.players[seat]?.name ?? `玩家${seat+1}`}{ctl.players[seat]?.away ? ' · 暂离' : ''}：{score > 0 ? '+' : ''}{score} 分 · 胡 {v.stats.wins[seat]} 次（自摸 {v.stats.selfDraws[seat]} / 点炮 {v.stats.discardWins[seat]}）{seat===v.dealer?' · 庄家':''}</li>)}</ol>{v.phase==='matchOver'&&<div className="wz-final-actions"><Button onClick={()=>ctl.leave()}>返回大厅</Button>{ctl.canRestart&&<Button variant="primary" onClick={()=>ctl.restart()}>再来一场</Button>}</div>}</section></div>}
  </main>;
}
