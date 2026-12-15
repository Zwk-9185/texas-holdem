import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { StatsStore } from '../src/stats';

describe('个人战绩存储', () => {
  it('原子持久化且文件只包含 token 哈希，重新加载可读', () => {
    const dir = mkdtempSync(join(tmpdir(), 'park-stats-'));
    try {
      const path = join(dir, 'data', 'stats.json');
      const token = 'secret-token-never-write-this';
      const first = new StatsStore(path);
      first.add(token, 'texas', 125, 1);
      first.add(token, 'wenzhou', -25, 2);
      const content = readFileSync(path, 'utf8');
      expect(content).not.toContain(token);
      expect(content).toContain(createHash('sha256').update(token).digest('hex'));
      expect(new StatsStore(path).get(token)).toMatchObject({ total: { net: 100, hands: 3 }, games: { texas: { net: 125, hands: 1 }, wenzhou: { net: -25, hands: 2 } } });
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

import { PROTOCOL_VERSION } from '@park/protocol';
import type { ServerMessage } from '@park/protocol';
import { Hub } from '../src/rooms';

function hubMessageTest(gameId: 'texas' | 'wenzhou') {
  const messages: ServerMessage[] = [];
  const hub = new Hub();
  const connection = hub.connect((m) => messages.push(m));
  const send = (message: object) => connection.onMessage(JSON.stringify(message));
  const token = `hub-stats-${gameId}-personal-token`;
  send({ t: 'hello', token, name: '玩家', v: PROTOCOL_VERSION });
  send({ t: 'create', gameId, seats: gameId === 'texas' ? 2 : 4 });
  const roomCode = messages.find((m) => m.t === 'room')?.t === 'room' ? (messages.find((m) => m.t === 'room') as Extract<ServerMessage, { t: 'room' }>).room.code : '';
  send({ t: 'start' });
  const room = hub.rooms.get(roomCode)! as unknown as { table: { state: any }; syncLedger: () => void };
  return { hub, token, messages, room };
}

describe('结算统计采集', () => {
  it('德州净输赢和手数只记一次，welcome 携带初始统计', () => {
    const { hub, token, messages, room } = hubMessageTest('texas');
    expect(messages.find((m) => m.t === 'welcome')).toMatchObject({ t: 'welcome', stats: { total: { net: 0, hands: 0 } } });
    room.table.state.phase = 'handOver';
    room.table.state.players[0].hole = [{}];
    room.table.state.result = { handNo: 1, net: [42, -42] };
    room.syncLedger();
    room.syncLedger();
    expect(hub.getStats(token)).toMatchObject({ total: { net: 42, hands: 1 }, games: { texas: { net: 42, hands: 1 } } });
    expect(messages.some((m) => m.t === 'stats')).toBe(true);
    hub.dispose();
  });

  it('温州麻将从上盘结算快照计算包含盘中罚分的增量', () => {
    const { hub, token, room } = hubMessageTest('wenzhou');
    room.table.state.phase = 'roundOver';
    room.table.state.handNo = 2;
    room.table.state.scores = [8, -2, -3, -3];
    room.syncLedger();
    room.syncLedger();
    expect(hub.getStats(token)).toMatchObject({ total: { net: 8, hands: 1 }, games: { wenzhou: { net: 8, hands: 1 } } });
    hub.dispose();
  });
});
