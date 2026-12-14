import type { Card } from '@park/engine';
import type { ComponentType } from 'react';
import { lazy } from 'react';
import type { GameController } from '../lib/controller';

/**
 * 前端玩法注册表：每个玩法 = 引擎中的规则定义（按 id 关联）+ 一个牌桌界面组件 + 大厅展示信息。
 * 新增玩法时，在引擎注册 GameDefinition，并在这里添加对应的界面即可。
 */
export interface GameUI {
  id: string;
  Board: ComponentType<{ ctl: GameController }>;
  /** 大厅卡片的配色（渐变起止色） */
  tint: [string, string];
  /** 大厅卡片上展示的几张牌 */
  showcase: Card[];
  /** 麻将类玩法：大厅卡片上展示的麻将牌 */
  tiles?: { id: number; suit: 'wan' | 'tiao' | 'tong'; rank: number }[];
  /** 人数说明 */
  people: string;
  /** 额外标签 */
  badge?: string;
  /** showcase 中哪些牌显示为万能牌 */
  wildIds?: number[];
  /** 自定义大厅卡片插画（桌游等非牌类玩法） */
  Art?: ComponentType;
}

const c = (id: number, suit: Card['suit'], rank: number): Card => ({ id, suit, rank });

export const GAME_UIS: GameUI[] = [
  {
    id: 'texas',
    Board: lazy(() => import('./texas/TexasBoard')),
    tint: ['#2f6b55', '#163c30'],
    showcase: [c(1, 'S', 14), c(2, 'H', 14), c(3, 'S', 13)],
    people: '2–10 人',
  },
  {
    id: 'wenzhou',
    Board: lazy(() => import('./wenzhou/WenzhouBoard')),
    tint: ['#c86a35', '#713b2b'],
    showcase: [c(1, 'D', 1), c(2, 'C', 1), c(3, 'H', 9)],
    tiles: [{ id: 0, suit: 'wan', rank: 1 }, { id: 9, suit: 'tong', rank: 1 }, { id: 18, suit: 'tiao', rank: 1 }],
    people: '4 人',
    badge: '地方麻将',
  },
  {
    id: 'sichuan',
    Board: lazy(() => import('./sichuan/SichuanBoard')),
    tint: ['#477f61', '#214637'],
    showcase: [c(1, 'S', 1), c(2, 'H', 5), c(3, 'D', 9)],
    tiles: [{ id: 0, suit: 'wan', rank: 1 }, { id: 49, suit: 'tong', rank: 4 }, { id: 98, suit: 'tiao', rank: 7 }],
    people: '4 人',
    badge: '一家胡即结束',
  },
];

export function getGameUI(id: string): GameUI | undefined {
  return GAME_UIS.find((g) => g.id === id);
}
