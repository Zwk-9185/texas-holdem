import type { AnyGame } from '@park/engine';
import { getGame } from '@park/engine';
import { normalizeRoomCode } from '@park/protocol';
import { ArrowRight, Code2, Play, Server, Settings2, Users } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useState } from 'react';
import { PlayingCard } from '../components/PlayingCard';
import { PavilionMark } from '../components/Brand';
import { MahjongTile } from '../components/MahjongTile';
import { Avatar } from '../components/Seat';
import { Button, IconButton } from '../components/ui';
import type { GameUI } from '../games';
import { GAME_UIS } from '../games';
import { clearSavedLocal, loadSavedLocal } from '../lib/controller';
import { formatChips } from '../lib/format';
import { online, useOnline } from '../lib/online';
import { isNative } from '../lib/platform';
import { navigate } from '../lib/router';
import { appServer, serverStore } from '../lib/server';
import { profile } from '../lib/store';
import { markFreshStart } from './LocalGame';
import { ServerSheet } from './ServerSheet';
import { SettingsSheet } from './SettingsSheet';
import { SetupSheet } from './SetupSheet';
import './home.css';

const REPO_URL = 'https://github.com/solitern/DeskPark';

function GameArt({ ui }: { ui: GameUI }) {
  if (ui.Art) {
    return (
      <div
        className="gtile__art"
        style={{ '--t1': ui.tint[0], '--t2': ui.tint[1] } as CSSProperties}
      >
        <ui.Art />
      </div>
    );
  }
  if (ui.tiles) {
    return (
      <div
        className="gtile__art"
        style={{ '--t1': ui.tint[0], '--t2': ui.tint[1] } as CSSProperties}
      >
        <div className="gtile__tiles">
          {ui.tiles.map((t, i) => (
            <MahjongTile
              key={t.id}
              tile={t}
              w="clamp(34px, 7vw, 46px)"
              style={{ '--i': i - 1 } as CSSProperties}
            />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="gtile__art" style={{ '--t1': ui.tint[0], '--t2': ui.tint[1] } as CSSProperties}>
      <div className="gtile__fan">
        {ui.showcase.map((c, i) => (
          <PlayingCard
            key={c.id}
            card={c}
            w="clamp(40px, 9vw, 58px)"
            wild={ui.wildIds?.includes(c.id)}
            style={{ '--i': i - (ui.showcase.length - 1) / 2 } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}

function GameTile({
  ui,
  def,
  onPick,
}: {
  ui: GameUI;
  def: AnyGame;
  onPick: (mode: 'local' | 'online') => void;
}) {
  return (
    <article className="gtile">
      <GameArt ui={ui} />
      <div className="gtile__body">
        <div className="gtile__head">
          <h3>{def.meta.name}</h3>
          <span className="gtile__people">
            <Users size={13} /> {ui.people}
          </span>
        </div>
        <p className="gtile__tagline">{def.meta.tagline}</p>
        <div className="gtile__actions">
          {def.meta.category !== 'mahjong' && (
            <Button variant="primary" size="sm" onClick={() => onPick('local')}>
              <Play size={14} /> 单人
            </Button>
          )}
          <Button size="sm" onClick={() => onPick('online')}>
            <Users size={14} /> 联机
          </Button>
        </div>
      </div>
      {ui.badge && <span className="gtile__badge">{ui.badge}</span>}
    </article>
  );
}

export function Home() {
  const p = profile.use();
  const net = useOnline();
  const [setup, setSetup] = useState<{ gameId: string; mode: 'local' | 'online' } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [code, setCode] = useState('');
  const [resume, setResume] = useState(
    () => GAME_UIS.map((g) => (loadSavedLocal(g.id) ? g.id : null)).find(Boolean) ?? null,
  );
  const resumeDef = resume ? getGame(resume) : null;

  // App：联机前要先填服务器地址，填好后接着做刚才想做的事
  serverStore.use();
  const server = isNative ? appServer() : null;
  const [askServer, setAskServer] = useState<{ then?: () => void } | null>(null);
  const withServer = (then: () => void) => {
    if (isNative && !server) setAskServer({ then });
    else then();
  };

  const join = () => {
    const c = normalizeRoomCode(code);
    if (c.length === 4) withServer(() => navigate(`/room/${c}`));
  };

  const groups = [
    { id: 'texas', title: '德州扑克', games: GAME_UIS.filter((g) => g.id === 'texas') },
    { id: 'wenzhou', title: '温州麻将', games: GAME_UIS.filter((g) => g.id === 'wenzhou') },
    { id: 'sichuan', title: '四川麻将', games: GAME_UIS.filter((g) => g.id === 'sichuan') },
  ];
  const tile = (ui: GameUI) => (
    <GameTile
      key={ui.id}
      ui={ui}
      def={getGame(ui.id)!}
      onPick={(mode) => {
        const start = () => setSetup({ gameId: ui.id, mode });
        if (mode === 'online') withServer(start);
        else start();
      }}
    />
  );

  return (
    <div className="home">
      <header className="home__top">
        <div className="brand">
          <PavilionMark size={34} className="brand__mark" />
          <span className="brand__text">
            <strong>德州扑克</strong>
            <small>朋友联机 · 虚拟筹码</small>
          </span>
        </div>
        <div className="home__me">
          <button className="me-chip" onClick={() => setSettingsOpen(true)} aria-label="修改昵称">
            <Avatar name={p.name} avatar={p.avatar} size={28} />
            <span>{p.name}</span>
          </button>
          <IconButton label="设置" onClick={() => setSettingsOpen(true)}>
            <Settings2 size={19} />
          </IconButton>
        </div>
      </header>

      <section className="hero">
        <h1>
          和朋友在线打牌，
          <br />
          也可单人人机。
        </h1>
        <p>
          和朋友在线打牌 · 虚拟筹码。
          {isNative ? '单人不用联网，联机填好服务器地址就行。' : '打开网页即玩，无需下载。'}
        </p>
        <form
          className="join"
          onSubmit={(e) => {
            e.preventDefault();
            join();
          }}
        >
          <input
            value={code}
            onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
            placeholder="输入 4 位房间号"
            inputMode="text"
            autoCapitalize="characters"
            aria-label="房间号"
          />
          <Button variant="primary" type="submit" disabled={code.length !== 4}>
            加入 <ArrowRight size={15} />
          </Button>
        </form>
        {isNative && (
          <button type="button" className="server-chip" onClick={() => setAskServer({})}>
            <Server size={14} />
            <span>{server ? `服务器 ${server.label}` : '还没填联机服务器，点这里填写'}</span>
          </button>
        )}
      </section>

      {net.room && (
        <section className="resume">
          <div>
            <strong>你在房间 {net.room.code} 中</strong>
            <span>
              {getGame(net.room.gameId)?.meta.name} ·{' '}
              {net.room.status === 'playing' ? '对局进行中' : '等待开局'}
            </span>
          </div>
          <div className="resume__actions">
            <Button variant="ghost" size="sm" onClick={() => online.send({ t: 'leave' })}>
              离开
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate(`/room/${net.room!.code}`)}>
              回到房间
            </Button>
          </div>
        </section>
      )}

      {resume && resumeDef && (
        <section className="resume">
          <div>
            <strong>继续上次的{resumeDef.meta.name}</strong>
            <span>单人对局已自动保存</span>
          </div>
          <div className="resume__actions">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearSavedLocal();
                setResume(null);
              }}
            >
              放弃
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate(`/play/${resume}`)}>
              继续
            </Button>
          </div>
        </section>
      )}

      <section className="record" aria-label="个人战绩">
        <div className="record__summary">
          <div><small>总输赢</small><strong className={net.stats ? net.stats.total.net >= 0 ? 'is-positive' : 'is-negative' : ''}>{net.stats ? `${net.stats.total.net > 0 ? '+' : net.stats.total.net < 0 ? '−' : ''}${formatChips(Math.abs(net.stats.total.net))} 筹码` : net.status === 'connecting' || net.status === 'reconnecting' ? '加载中…' : '—'}</strong></div>
          <div><small>总手数</small><strong>{net.stats ? `${net.stats.total.hands} 手` : '—'}</strong></div>
        </div>
        {!net.stats || net.stats.total.hands === 0 ? <p className="record__empty">{net.status === 'connecting' || net.status === 'reconnecting' ? '正在读取战绩…' : '还没有战绩，打一局联机对局后这里会显示你的输赢'}</p> : (
          <div className="record__games">
            {([['texas', '德州扑克'], ['wenzhou', '温州麻将'], ['sichuan', '四川麻将']] as const).map(([id, name]) => {
              const game = net.stats?.games[id];
              return <div className="record__game" key={id}><span>{name}</span>{game ? <><strong className={game.net >= 0 ? 'is-positive' : 'is-negative'}>{game.net > 0 ? '+' : game.net < 0 ? '−' : ''}{formatChips(Math.abs(game.net))}</strong><span>{game.hands} 手</span></> : <span>未玩</span>}</div>;
            })}
          </div>
        )}
        <small className="record__note">战绩按当前浏览器身份统计，换设备或清缓存会重新计算</small>
      </section>

      {groups.map((g) => (
        <section className="games-group" key={g.id}>
          <h2>{g.title}</h2>
          <div className="games">{g.games.map(tile)}</div>
        </section>
      ))}

      <footer className="home__foot">
        <span>德州扑克 · v{import.meta.env.VITE_APP_VERSION ?? '?'}</span>
        <a href={REPO_URL} target="_blank" rel="noreferrer">
          <Code2 size={14} /> 源码
        </a>
      </footer>

      {setup && (
        <SetupSheet
          gameId={setup.gameId}
          mode={setup.mode}
          onClose={() => setSetup(null)}
          onStart={() => {
            if (setup.mode === 'local') {
              markFreshStart();
              navigate(`/play/${setup.gameId}`);
            } else {
              navigate('/room/new');
            }
          }}
        />
      )}
      {askServer && <ServerSheet onClose={() => setAskServer(null)} onSaved={askServer.then} />}
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} showProfile />
    </div>
  );
}
