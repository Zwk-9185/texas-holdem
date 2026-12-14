import { wz } from '@park/engine';
import type { GameController } from '../../lib/controller';

type Ctl = GameController<wz.WzView, wz.WzAction>;
const honors = ['东','南','西','北','中','发','白'];
function label(t:number) { return t<27 ? `${'一二三四五六七八九'[t%9]}${['万','筒','条'][Math.floor(t/9)]}` : honors[t-27]; }
export default function WenzhouBoard({ctl}:{ctl:Ctl}) {
  const v=ctl.view; if(!v)return null;
  const myTurn=ctl.seat===v.turn;
  const ranking=[...v.scores].map((score,seat)=>({score,seat})).sort((a,b)=>b.score-a.score);
  return <main className="mj-table">
    <header className="mj-table__top"><strong>温州麻将</strong><span>财神：{label(v.wild)} · 牌墙 {v.wall} 张</span><span>庄家：{ctl.players[v.dealer]?.name??'东'}</span></header>
    <section className="mj-table__center"><div>得分：{v.scores.map((x,i)=><span key={i}> {ctl.players[i]?.name??`玩家${i+1}`} {x}</span>)}</div>
      <div className="wz-discard">{v.discards.map((d,i)=><span key={i} title={ctl.players[d.seat]?.name}>{label(d.tile)}</span>)}</div>
      <p>{v.phase==='roundOver'||v.phase==='matchOver'?v.result:myTurn?(v.drawn===null?'请摸牌':'请打牌'): `等待 ${ctl.players[v.turn]?.name??'玩家'} 行动`}</p>
      {v.phase==='matchOver'&&<ol aria-label="最终排行榜">{ranking.map(({score,seat})=><li key={seat}>{ctl.players[seat]?.name??`玩家${seat+1}`}：{score} 分</li>)}</ol>}
    </section>
    <section className="wz-hand">{v.hand.map((t,i)=><button key={`${t}-${i}`} disabled={!v.actions.some(a=>a.type==='discard'&&a.tile===t)} onClick={()=>ctl.act({type:'discard',tile:t})}>{label(t)}</button>)}</section>
    <footer className="wz-actions">{v.actions.map((a,i)=><button key={`${a.type}-${i}`} onClick={()=>ctl.act(a)}>{a.type==='ready'?'准备下一盘':a.type==='draw'?'摸牌':a.type==='hu'?'胡牌':a.type==='pass'?'过':a.type==='peng'?'碰':a.type==='gang'?`${a.mode==='an'?'暗':a.mode==='bu'?'补':'明'}杠`:a.type==='chi'?`吃 ${label(a.tiles[0])}${label(a.tiles[1])}`:''}</button>)}{v.listening.length>0&&<span>听：{v.listening.map(label).join('、')}</span>}{ctl.mode==='online'&&<button onClick={()=>ctl.leave('away')}>暂离</button>}</footer>
  </main>;
}
