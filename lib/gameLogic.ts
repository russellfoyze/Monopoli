import {
  BOARD_TILES,
  COLOR_GROUPS,
  BoardTile,
  Card,
  GameState,
  Player,
  TradeOffer,
} from './boardData';

export function playerOwnsFullSet(
  playerId: string,
  groupName: string,
  propertyOwners: Record<number, string>
): boolean {
  const ids = COLOR_GROUPS[groupName];
  if (!ids || ids.length === 0) return false;
  return ids.every((id) => propertyOwners[id] === playerId);
}

export function calculateRent(tile: BoardTile, diceTotal: number, state: GameState): number {
  const ownerId = state.propertyOwners[tile.id];
  if (!ownerId || state.mortgaged[tile.id]) return 0;
  const owner = state.players.find((p) => p.id === ownerId);
  if (!owner || owner.bankrupt) return 0;
  if (owner.inJail && !state.rules.jailRent) return 0;

  if (tile.type === 'PROPERTY') {
    const h = state.houses[tile.id] || 0;
    if (!tile.rent) return 0;
    let rent = tile.rent[h] || 0;
    if (
      h === 0 &&
      state.rules.doubleRent &&
      tile.group &&
      playerOwnsFullSet(ownerId, tile.group, state.propertyOwners)
    ) {
      rent *= 2;
    }
    return rent;
  }

  if (tile.type === 'RAILROAD') {
    const count = [5, 15, 25, 35].filter(
      (id) => state.propertyOwners[id] === ownerId && !state.mortgaged[id]
    ).length;
    if (!tile.rent) return 25;
    return tile.rent[Math.max(0, Math.min(3, count - 1))] || 25;
  }

  if (tile.type === 'UTILITY') {
    const count = [12, 28].filter(
      (id) => state.propertyOwners[id] === ownerId && !state.mortgaged[id]
    ).length;
    return diceTotal * (count >= 2 ? 10 : 4);
  }

  return 0;
}

export function getMortgageValue(tile: BoardTile): number {
  return Math.floor(tile.price / 2);
}

export function getUnmortgageCost(tile: BoardTile): number {
  return Math.round(tile.price * 0.55);
}

export function evaluateBotBid(
  bot: Player,
  tile: BoardTile,
  currentBid: number,
  propertyOwners?: Record<number, string>
): { willBid: boolean; nextBid: number } {
  let groupMultiplier = 1.0;
  if (propertyOwners && tile.group && COLOR_GROUPS[tile.group]) {
    const groupIds = COLOR_GROUPS[tile.group];
    const ownedInGroup = groupIds.filter((id) => propertyOwners[id] === bot.id).length;
    if (ownedInGroup > 0) {
      groupMultiplier = ownedInGroup === groupIds.length - 1 ? 1.5 : 1.25;
    }
  }
  const maxWilling = Math.round(tile.price * groupMultiplier * (0.85 + Math.random() * 0.35));
  if (currentBid + 10 <= maxWilling && bot.money > currentBid + 80) {
    const increment = Math.random() < 0.3 ? 20 : 10;
    return { willBid: true, nextBid: currentBid + increment };
  }
  return { willBid: false, nextBid: currentBid };
}

export function evaluateBotTrade(
  trade: TradeOffer,
  state?: GameState
): boolean {
  // Never accept if target bot can't afford requested cash or doesn't own requested props
  if (state) {
    const target = state.players.find((p) => p.id === trade.toId);
    const sender = state.players.find((p) => p.id === trade.fromId);
    if (!target || !sender || target.bankrupt || sender.bankrupt) return false;
    if (target.money < trade.reqCash || sender.money < trade.offerCash) return false;
    if (!trade.offerProps.every((tid) => state.propertyOwners[tid] === sender.id)) return false;
    if (!trade.reqProps.every((tid) => state.propertyOwners[tid] === target.id)) return false;

    // Protect bot from breaking its own completed color set unless getting a better set
    for (const tid of trade.reqProps) {
      const tile = BOARD_TILES[tid];
      if (tile?.group && playerOwnsFullSet(target.id, tile.group, state.propertyOwners)) {
        return false;
      }
    }
  }

  const offerPropVal = trade.offerProps.reduce(
    (sum, id) => sum + (BOARD_TILES[id]?.price || 0),
    0
  );
  const reqPropVal = trade.reqProps.reduce(
    (sum, id) => sum + (BOARD_TILES[id]?.price || 0),
    0
  );
  const totalOffered = trade.offerCash + offerPropVal;
  const totalRequested = trade.reqCash + reqPropVal;
  if (totalRequested === 0 && totalOffered === 0) return false;
  return totalOffered >= totalRequested * 0.95;
}

/**
 * Finds a mutually useful trade proposal for a bot trying to complete a color set.
 */
export function findBotTradeProposal(
  bot: Player,
  state: GameState,
  includeHumans: boolean = false
): TradeOffer | null {
  if (bot.bankrupt || bot.money < 120) return null;

  const myUnimprovedProps = Object.entries(state.propertyOwners)
    .filter(
      ([tid, oid]) =>
        oid === bot.id &&
        (state.houses[Number(tid)] || 0) === 0 &&
        !state.mortgaged[Number(tid)]
    )
    .map(([tid]) => Number(tid));

  for (const [groupName, groupIds] of Object.entries(COLOR_GROUPS)) {
    if (groupName === 'Railroad' || groupName === 'Utility') continue;
    if (playerOwnsFullSet(bot.id, groupName, state.propertyOwners)) continue;

    const myOwned = groupIds.filter((id) => state.propertyOwners[id] === bot.id);
    if (myOwned.length === 0) continue;

    const missing = groupIds.filter((id) => {
      const oid = state.propertyOwners[id];
      return oid && oid !== bot.id && (state.houses[id] || 0) === 0;
    });

    // Target a missing property when bot holds all other tiles in that group (or at least 1 in 2-tile set)
    if (myOwned.length >= groupIds.length - 1 && missing.length === 1) {
      const targetTileId = missing[0];
      const targetTile = BOARD_TILES[targetTileId];
      const targetOwnerId = state.propertyOwners[targetTileId];
      const targetPlayer = state.players.find((p) => p.id === targetOwnerId);

      if (!targetPlayer || targetPlayer.bankrupt) continue;
      if (!includeHumans && !targetPlayer.isBot) continue;

      // Never ask for a property that belongs to target's already complete set
      if (playerOwnsFullSet(targetPlayer.id, groupName, state.propertyOwners)) continue;

      // Try swapping an unrelated unimproved property + cash top-up, or pure cash
      const spareProp = myUnimprovedProps.find((pid) => {
        const pt = BOARD_TILES[pid];
        if (!pt || pt.group === groupName) return false;
        if (pt.group && playerOwnsFullSet(bot.id, pt.group, state.propertyOwners)) return false;
        return true;
      });

      const targetVal = targetTile.price;
      if (spareProp !== undefined) {
        const sparePrice = BOARD_TILES[spareProp].price;
        const cashDiff = Math.max(0, Math.ceil((targetVal * 1.15 - sparePrice) / 10) * 10);
        if (bot.money >= cashDiff + 80) {
          return {
            fromId: bot.id,
            toId: targetPlayer.id,
            offerCash: cashDiff,
            reqCash: 0,
            offerProps: [spareProp],
            reqProps: [targetTileId],
          };
        }
      } else {
        const cashOffer = Math.ceil((targetVal * 1.3) / 10) * 10;
        if (bot.money >= cashOffer + 120) {
          return {
            fromId: bot.id,
            toId: targetPlayer.id,
            offerCash: cashOffer,
            reqCash: 0,
            offerProps: [],
            reqProps: [targetTileId],
          };
        }
      }
    }
  }
  return null;
}

export function liquidateBotAssets(
  state: GameState,
  botId: string
): { nextState: GameState; logs: string[]; stillInDebt: boolean } {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return { nextState: state, logs: [], stillInDebt: false };

  let cash = bot.money;
  if (cash >= 0) return { nextState: state, logs: [], stillInDebt: false };

  const houses = { ...state.houses };
  const mortgaged = { ...state.mortgaged };
  const logs: string[] = [];

  // 1. Sell houses first
  for (const [tidStr, oid] of Object.entries(state.propertyOwners)) {
    if (cash >= 0) break;
    if (oid !== botId) continue;
    const tid = Number(tidStr);
    const tile = BOARD_TILES[tid];
    while ((houses[tid] || 0) > 0 && cash < 0) {
      houses[tid] = (houses[tid] || 0) - 1;
      const refund = (tile?.houseCost || 100) / 2;
      cash += refund;
      logs.push(`💰 ${bot.name} টাকা জোগাড় করতে ${tile.short}-এর ১টি বাড়ি বেচে দিলেন।`);
    }
  }

  // 2. Mortgage unimproved properties
  for (const [tidStr, oid] of Object.entries(state.propertyOwners)) {
    if (cash >= 0) break;
    if (oid !== botId) continue;
    const tid = Number(tidStr);
    const tile = BOARD_TILES[tid];
    if (!mortgaged[tid] && (houses[tid] || 0) === 0 && tile) {
      mortgaged[tid] = true;
      const val = getMortgageValue(tile);
      cash += val;
      logs.push(`🏦 ${bot.name} ${tile.short} বন্ধক রেখে ৳${val} নিলেন।`);
    }
  }

  const nextState: GameState = {
    ...state,
    houses,
    mortgaged,
    players: state.players.map((p) => (p.id === botId ? { ...p, money: cash } : p)),
  };

  return { nextState, logs, stillInDebt: cash < 0 };
}

export function buildBotHouses(
  state: GameState,
  botId: string
): { nextState: GameState; logs: string[]; builtAny: boolean } {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot || bot.bankrupt) return { nextState: state, logs: [], builtAny: false };

  let remainingCash = bot.money;
  const updatedHouses = { ...state.houses };
  const updatedMortgaged = { ...state.mortgaged };
  const logs: string[] = [];
  let builtAny = false;

  // Unmortgage properties if bot has surplus cash
  for (const [tidStr, oid] of Object.entries(state.propertyOwners)) {
    if (oid !== botId) continue;
    const tid = Number(tidStr);
    if (!updatedMortgaged[tid]) continue;
    const tile = BOARD_TILES[tid];
    const unmortCost = tile ? getUnmortgageCost(tile) : 9999;
    if (tile && remainingCash >= unmortCost + 250) {
      remainingCash -= unmortCost;
      updatedMortgaged[tid] = false;
      builtAny = true;
      logs.push(`🏦 ${bot.name} ${tile.short} বন্ধক ছাড়িয়ে নিলেন।`);
    }
  }

  // Build houses/hotels on complete color sets
  for (const [tidStr, oid] of Object.entries(state.propertyOwners)) {
    if (oid !== botId) continue;
    const tid = Number(tidStr);
    const tile = BOARD_TILES[tid];
    if (
      tile &&
      tile.type === 'PROPERTY' &&
      tile.group &&
      playerOwnsFullSet(botId, tile.group, state.propertyOwners)
    ) {
      const h = updatedHouses[tid] || 0;
      const cost = tile.houseCost || 100;
      if (h < 5 && remainingCash >= cost + 200 && !updatedMortgaged[tid]) {
        remainingCash -= cost;
        updatedHouses[tid] = h + 1;
        builtAny = true;
        logs.push(
          `🏗️ ${bot.name} ${tile.short}-এ নতুন ${h + 1 === 5 ? 'হোটেল' : 'বাড়ি'} তুলেছেন!`
        );
      }
    }
  }

  if (!builtAny) return { nextState: state, logs: [], builtAny: false };

  const nextState: GameState = {
    ...state,
    houses: updatedHouses,
    mortgaged: updatedMortgaged,
    players: state.players.map((p) =>
      p.id === botId ? { ...p, money: remainingCash } : p
    ),
  };

  return { nextState, logs, builtAny: true };
}

export function applyBankruptcyToState(
  state: GameState,
  playerId: string,
  creditorId?: string | null
): GameState {
  const bankruptPlayer = state.players.find((p) => p.id === playerId);
  const validCreditor =
    creditorId && creditorId !== playerId
      ? state.players.find((p) => p.id === creditorId && !p.bankrupt) || null
      : null;

  const newOwners = { ...state.propertyOwners };
  const newHouses = { ...state.houses };
  const newMortgaged = { ...state.mortgaged };
  let creditorHouseRefund = 0;

  Object.keys(newOwners).forEach((tidStr) => {
    const tid = Number(tidStr);
    if (newOwners[tid] === playerId) {
      const housesCount = newHouses[tid] || 0;
      if (validCreditor) {
        if (housesCount > 0) {
          const tile = BOARD_TILES[tid];
          creditorHouseRefund += housesCount * Math.floor((tile?.houseCost || 100) / 2);
        }
        newOwners[tid] = validCreditor.id;
        delete newHouses[tid];
      } else {
        delete newOwners[tid];
        delete newHouses[tid];
        delete newMortgaged[tid];
      }
    }
  });

  const transferredJailCards = validCreditor ? bankruptPlayer?.jailCards || 0 : 0;

  const updatedPlayers = state.players.map((p) => {
    if (p.id === playerId) {
      return { ...p, bankrupt: true, money: 0, jailCards: 0, inJail: false, jailTurns: 0 };
    }
    if (validCreditor && p.id === validCreditor.id) {
      return {
        ...p,
        money: p.money + creditorHouseRefund,
        jailCards: p.jailCards + transferredJailCards,
      };
    }
    return p;
  });

  let auction = state.auction;
  if (auction && auction.leaderId === playerId) {
    const tile = BOARD_TILES[auction.tileId];
    auction = {
      ...auction,
      leaderId: null,
      bid: Math.max(10, tile?.price ? Math.floor(tile.price / 2) : 10),
    };
  }

  let pendingTrade = state.pendingTrade;
  if (pendingTrade && (pendingTrade.fromId === playerId || pendingTrade.toId === playerId)) {
    pendingTrade = null;
  }

  return {
    ...state,
    players: updatedPlayers,
    propertyOwners: newOwners,
    houses: newHouses,
    mortgaged: newMortgaged,
    auction,
    pendingTrade,
  };
}

export function applyTradeToState(
  state: GameState,
  trade: TradeOffer
): GameState | null {
  const from = state.players.find((p) => p.id === trade.fromId);
  const to = state.players.find((p) => p.id === trade.toId);
  if (!from || !to || from.bankrupt || to.bankrupt) return null;

  if (from.money < trade.offerCash || to.money < trade.reqCash) return null;
  if (!trade.offerProps.every((tid) => state.propertyOwners[tid] === from.id)) return null;
  if (!trade.reqProps.every((tid) => state.propertyOwners[tid] === to.id)) return null;
  // Cannot trade properties with buildings
  if (trade.offerProps.some((tid) => (state.houses[tid] || 0) > 0)) return null;
  if (trade.reqProps.some((tid) => (state.houses[tid] || 0) > 0)) return null;

  const newOwners = { ...state.propertyOwners };
  trade.offerProps.forEach((tid) => {
    newOwners[tid] = to.id;
  });
  trade.reqProps.forEach((tid) => {
    newOwners[tid] = from.id;
  });

  return {
    ...state,
    propertyOwners: newOwners,
    players: state.players.map((p) => {
      if (p.id === from.id) return { ...p, money: p.money - trade.offerCash + trade.reqCash };
      if (p.id === to.id) return { ...p, money: p.money + trade.offerCash - trade.reqCash };
      return p;
    }),
  };
}

export function applyCardActionToState(
  state: GameState,
  playerId: string,
  card: Card,
  rolledDouble: boolean
): {
  nextState: GameState;
  moveSteps?: number;
  moveTarget?: number;
  logMessage?: string;
} {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return { nextState: state };

  if (card.action === 'CASH' && card.amount !== undefined) {
    const nextMoney = player.money + (card.amount || 0);
    return {
      nextState: {
        ...state,
        freeParkingPot:
          card.amount < 0 && state.rules.freeParking
            ? state.freeParkingPot + Math.abs(card.amount)
            : state.freeParkingPot,
        players: state.players.map((p) =>
          p.id === playerId ? { ...p, money: nextMoney } : p
        ),
        turnPhase: nextMoney < 0 ? 'ACTION_DONE' : rolledDouble ? 'ROLL' : 'ACTION_DONE',
      },
    };
  }

  if (card.action === 'JAIL') {
    return {
      nextState: {
        ...state,
        players: state.players.map((p) =>
          p.id === playerId
            ? { ...p, position: 10, inJail: true, jailTurns: 0 }
            : p
        ),
        turnPhase: 'ACTION_DONE',
        doublesStreak: 0,
      },
    };
  }

  if (card.action === 'JAIL_CARD') {
    return {
      nextState: {
        ...state,
        players: state.players.map((p) =>
          p.id === playerId ? { ...p, jailCards: p.jailCards + 1 } : p
        ),
        turnPhase: rolledDouble ? 'ROLL' : 'ACTION_DONE',
      },
    };
  }

  if (card.action === 'MOVE_TO' && card.target !== undefined) {
    const steps = (card.target - player.position + 40) % 40;
    return {
      nextState: state,
      moveSteps: steps,
      moveTarget: card.target,
    };
  }

  if (card.action === 'MOVE_REL' && card.delta !== undefined) {
    const target = (player.position + card.delta + 40) % 40;
    return {
      nextState: state,
      moveSteps: card.delta,
      moveTarget: target,
    };
  }

  if (card.action === 'REPAIRS' && card.house !== undefined && card.hotel !== undefined) {
    let cost = 0;
    Object.entries(state.propertyOwners).forEach(([tidStr, oid]) => {
      if (oid === playerId) {
        const tid = Number(tidStr);
        const h = state.houses[tid] || 0;
        cost += h === 5 ? (card.hotel || 100) : h * (card.house || 25);
      }
    });
    const nextMoney = player.money - cost;
    return {
      nextState: {
        ...state,
        freeParkingPot: state.rules.freeParking
          ? state.freeParkingPot + cost
          : state.freeParkingPot,
        players: state.players.map((p) =>
          p.id === playerId ? { ...p, money: nextMoney } : p
        ),
        turnPhase: nextMoney < 0 ? 'ACTION_DONE' : rolledDouble ? 'ROLL' : 'ACTION_DONE',
      },
      logMessage: `🔧 ${player.name} মেরামত বাবদ ৳${cost} পরিশোধ করলেন।`,
    };
  }

  if (card.action === 'PAY_ALL' && card.amount) {
    const amt = card.amount;
    const otherCount = state.players.filter((p) => p.id !== playerId && !p.bankrupt).length;
    const nextMoney = player.money - amt * otherCount;
    return {
      nextState: {
        ...state,
        players: state.players.map((p) => {
          if (p.id === playerId) return { ...p, money: nextMoney };
          if (!p.bankrupt) return { ...p, money: p.money + amt };
          return p;
        }),
        turnPhase: nextMoney < 0 ? 'ACTION_DONE' : rolledDouble ? 'ROLL' : 'ACTION_DONE',
      },
    };
  }

  if (card.action === 'COLLECT_ALL' && card.amount) {
    const amt = card.amount;
    const otherCount = state.players.filter((p) => p.id !== playerId && !p.bankrupt).length;
    const nextMoney = player.money + amt * otherCount;
    return {
      nextState: {
        ...state,
        players: state.players.map((p) => {
          if (p.id === playerId) return { ...p, money: nextMoney };
          if (!p.bankrupt) return { ...p, money: p.money - amt };
          return p;
        }),
        turnPhase: nextMoney < 0 ? 'ACTION_DONE' : rolledDouble ? 'ROLL' : 'ACTION_DONE',
      },
    };
  }

  return { nextState: state };
}

export function advanceTurnState(state: GameState): GameState {
  const aliveCount = state.players.filter((p) => !p.bankrupt).length;
  if (aliveCount <= 1) return state;

  let nextIdx = state.turnIndex;
  for (let i = 0; i < state.players.length; i++) {
    nextIdx = (nextIdx + 1) % state.players.length;
    if (!state.players[nextIdx].bankrupt) break;
  }

  const nextTurnNumber = nextIdx <= state.turnIndex ? state.turnNumber + 1 : state.turnNumber;

  return {
    ...state,
    turnIndex: nextIdx,
    turnNumber: nextTurnNumber,
    turnPhase: 'ROLL',
    doublesStreak: 0,
  };
}
