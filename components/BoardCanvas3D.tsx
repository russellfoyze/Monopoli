'use client';

import React, { useEffect, useMemo, useRef, useImperativeHandle, forwardRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  BOARD_TILES,
  BOARD_SIZE,
  CORNER_SIZE,
  TILE_WIDTH,
  GameState,
  Player,
  PlayerTokenType,
  getTokenMeta,
  normalizeCarToken,
} from '@/lib/boardData';
import { soundEngine } from '@/lib/soundEngine';
import { Language } from '@/lib/i18n';

export type CameraPresetType = 'classic' | 'top' | 'follow';
export type BoardEffectType = 'coins' | 'buy' | 'jail' | 'jackpot' | 'victory';

export interface BoardCanvas3DHandle {
  rollDice: (d1: number, d2: number, onComplete?: () => void) => void;
  animatePawnHop: (
    playerId: string,
    totalSteps: number,
    onStepPassedGo?: () => void,
    onComplete?: () => void
  ) => void;
  animateCardDraw: (deckType: 'CHANCE' | 'CHEST', onComplete?: () => void) => void;
  animatePoliceEscort: (playerId: string, fromTile: number, onComplete?: () => void) => void;
  setCameraPreset: (preset: CameraPresetType) => void;
  triggerTileEffect: (tileId: number, effect: BoardEffectType, accentColor?: string) => void;
}

interface BoardCanvas3DProps {
  state: GameState;
  onTileClick: (tileId: number) => void;
  cameraPreset: CameraPresetType;
  lang?: Language;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface RingWaveItem {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

export function getTileWorldPosition(tileId: number): THREE.Vector3 {
  const half = BOARD_SIZE / 2;
  const edgeMid = half - CORNER_SIZE / 2;
  if (tileId === 0) return new THREE.Vector3(edgeMid, 0.3, edgeMid);
  if (tileId === 10) return new THREE.Vector3(-edgeMid, 0.3, edgeMid);
  if (tileId === 20) return new THREE.Vector3(-edgeMid, 0.3, -edgeMid);
  if (tileId === 30) return new THREE.Vector3(edgeMid, 0.3, -edgeMid);

  if (tileId < 10) {
    const x = half - CORNER_SIZE - (tileId - 0.5) * TILE_WIDTH;
    return new THREE.Vector3(x, 0.3, edgeMid);
  } else if (tileId < 20) {
    const z = half - CORNER_SIZE - (tileId - 10.5) * TILE_WIDTH;
    return new THREE.Vector3(-edgeMid, 0.3, z);
  } else if (tileId < 30) {
    const x = -half + CORNER_SIZE + (tileId - 20.5) * TILE_WIDTH;
    return new THREE.Vector3(x, 0.3, -edgeMid);
  } else {
    const z = -half + CORNER_SIZE + (tileId - 30.5) * TILE_WIDTH;
    return new THREE.Vector3(edgeMid, 0.3, z);
  }
}

function getTokenOffsetRadius(tileId: number): number {
  return tileId % 10 === 0 ? 0.72 : 0.48;
}

function getTileTravelRotation(tileId: number): number {
  const tid = ((tileId % 40) + 40) % 40;
  if (tid < 10) return Math.PI;
  if (tid < 20) return Math.PI / 2;
  if (tid < 30) return 0;
  return -Math.PI / 2;
}

function getTileDimensions(tileId: number): { w: number; d: number } {
  if (tileId % 10 === 0) return { w: CORNER_SIZE, d: CORNER_SIZE };
  if (tileId < 10 || (tileId > 20 && tileId < 30)) {
    return { w: TILE_WIDTH, d: CORNER_SIZE };
  }
  return { w: CORNER_SIZE, d: TILE_WIDTH };
}

function getTileFromWorldPoint(pt: THREE.Vector3): number {
  const half = BOARD_SIZE / 2;
  if (Math.abs(pt.x) > half || Math.abs(pt.z) > half) return -1;
  const inInner =
    Math.abs(pt.x) < half - CORNER_SIZE && Math.abs(pt.z) < half - CORNER_SIZE;
  if (inInner) return -1;

  if (pt.z >= half - CORNER_SIZE) {
    if (pt.x >= half - CORNER_SIZE) return 0;
    if (pt.x <= -half + CORNER_SIZE) return 10;
    const idx = Math.floor((half - CORNER_SIZE - pt.x) / TILE_WIDTH) + 1;
    return Math.min(9, Math.max(1, idx));
  }
  if (pt.z <= -half + CORNER_SIZE) {
    if (pt.x <= -half + CORNER_SIZE) return 20;
    if (pt.x >= half - CORNER_SIZE) return 30;
    const idx = Math.floor((pt.x + half - CORNER_SIZE) / TILE_WIDTH) + 21;
    return Math.min(29, Math.max(21, idx));
  }
  if (pt.x <= -half + CORNER_SIZE) {
    const idx = Math.floor((half - CORNER_SIZE - pt.z) / TILE_WIDTH) + 11;
    return Math.min(19, Math.max(11, idx));
  }
  if (pt.x >= half - CORNER_SIZE) {
    const idx = Math.floor((pt.z + half - CORNER_SIZE) / TILE_WIDTH) + 31;
    return Math.min(39, Math.max(31, idx));
  }
  return -1;
}

function getResponsiveCameraPose(
  preset: 'classic' | 'top',
  width: number,
  height: number
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const safeW = Math.max(320, width || 1024);
  const safeH = Math.max(320, height || 768);
  const safeAspect = safeW / safeH;

  if (safeW >= 768) {
    // Desktop/Tablet uses Left & Right Sidebars in empty side margins; frame the board inside the open center space
    const sidebarReserved = safeW >= 1024 ? 536 : 464;
    const centerW = Math.max(320, safeW - sidebarReserved);
    const centerAspect = centerW / safeH;
    // tan(22deg) ~ 0.404 -> 2 * tan(22deg) ~ 0.808
    const distH = 26.8 / (0.808 * centerAspect);
    const distV = 27.6 / 0.808;
    const dist = Math.min(72, Math.max(34.5, distH, distV));

    if (preset === 'top') {
      return {
        pos: new THREE.Vector3(0, dist, 0.1),
        target: new THREE.Vector3(0, 0, 0),
      };
    }
    return {
      pos: new THREE.Vector3(0, dist * 0.69, dist * 0.725),
      target: new THREE.Vector3(0, 0, 0.25),
    };
  }

  // Mobile Portrait (< 768px): HUD occupies top & bottom strips, leaving tall center viewport
  if (preset === 'top') {
    const y = safeAspect < 1.05 ? Math.min(78, Math.max(35, 33.5 / safeAspect)) : 35;
    return {
      pos: new THREE.Vector3(0, y, 0.1),
      target: new THREE.Vector3(0, 0, 0.2),
    };
  }
  if (safeAspect < 1.05) {
    const dist = Math.min(78, Math.max(37, 33.8 / safeAspect));
    return {
      pos: new THREE.Vector3(0, dist * 0.80, dist * 0.60),
      target: new THREE.Vector3(0, 0, 0.4),
    };
  }
  return {
    pos: new THREE.Vector3(0, 24.5, 26.5),
    target: new THREE.Vector3(0, 0, 0.4),
  };
}

function createMahoganyWoodTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Rich mahogany base gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#442316');
  grad.addColorStop(0.5, '#381b10');
  grad.addColorStop(1, '#2b130a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Wood grain streaks
  for (let i = 0; i < 160; i++) {
    const y = Math.random() * size;
    const thickness = 1 + Math.random() * 4;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(92, 46, 26, 0.25)' : 'rgba(22, 8, 4, 0.28)';
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      size * 0.33,
      y + (Math.random() - 0.5) * 16,
      size * 0.66,
      y + (Math.random() - 0.5) * 16,
      size,
      y + (Math.random() - 0.5) * 8
    );
    ctx.stroke();
  }

  // Subtle plank seams
  ctx.strokeStyle = 'rgba(15, 5, 2, 0.45)';
  ctx.lineWidth = 2;
  for (let y = 128; y < size; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 8;
  return tex;
}

function createCardTopTexture(kind: 'CHEST' | 'CHANCE', lang: Language = 'bn'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(c);

  const isChance = kind === 'CHANCE';
  ctx.fillStyle = isChance ? '#14532d' : '#be185d';
  ctx.fillRect(0, 0, 256, 160);

  ctx.strokeStyle = isChance ? '#fde047' : '#fbcfe8';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 140);

  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 220, 124);
  ctx.setLineDash([]);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isChance ? '#fde047' : '#ffffff';
  ctx.font = 'bold 50px serif';
  ctx.fillText(isChance ? '❓' : '🧰', 128, 62);

  if (lang === 'en') {
    ctx.font = '900 24px sans-serif';
    ctx.fillText(isChance ? 'CHANCE' : 'COMMUNITY CHEST', 128, 116, 220);
  } else {
    ctx.font = '900 28px "Noto Sans Bengali", sans-serif';
    ctx.fillText(isChance ? 'সুযোগ গ্রহণ' : 'ভাগ্য পরীক্ষা', 128, 116, 220);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

function createCardBackRevealTexture(kind: 'CHANCE' | 'CHEST', lang: Language = 'bn'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 300;
  const ctx = c.getContext('2d');
  if (ctx) {
    const isChance = kind === 'CHANCE';
    const grad = ctx.createLinearGradient(0, 0, 512, 300);
    if (isChance) {
      grad.addColorStop(0, '#065f46');
      grad.addColorStop(1, '#022c22');
    } else {
      grad.addColorStop(0, '#be185d');
      grad.addColorStop(1, '#4c0519');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 300);

    // Outer metallic border & filigree inner frame
    ctx.strokeStyle = isChance ? '#facc15' : '#fbcfe8';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 484, 272);
    ctx.strokeStyle = isChance ? 'rgba(253, 224, 71, 0.55)' : 'rgba(244, 114, 182, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(26, 26, 460, 248);
    ctx.setLineDash([]);

    // Corner sparkles
    ctx.fillStyle = isChance ? '#fde047' : '#f9a8d4';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [
      [46, 46],
      [466, 46],
      [46, 254],
      [466, 254],
    ].forEach(([cx, cy]) => ctx.fillText('✦', cx, cy));

    // Glowing badge behind emblem
    ctx.beginPath();
    ctx.arc(256, 108, 46, 0, Math.PI * 2);
    ctx.fillStyle = isChance ? 'rgba(250, 204, 21, 0.16)' : 'rgba(244, 114, 182, 0.2)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isChance ? 'rgba(250, 204, 21, 0.5)' : 'rgba(251, 207, 232, 0.55)';
    ctx.stroke();

    ctx.font = 'bold 54px "Noto Sans Bengali", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(isChance ? '❓' : '💼', 256, 110);

    ctx.fillStyle = isChance ? '#fde047' : '#ffffff';
    ctx.font = '900 42px "Noto Sans Bengali", "Inter", sans-serif';
    ctx.fillText(
      lang === 'en' ? (isChance ? 'CHANCE' : 'COMMUNITY CHEST') : isChance ? 'সুযোগ গ্রহণ' : 'ভাগ্য পরীক্ষা',
      256,
      188,
      430
    );

    ctx.fillStyle = isChance ? '#a7f3d0' : '#fbcfe8';
    ctx.font = 'bold 21px "Noto Sans Bengali", "Inter", sans-serif';
    ctx.fillText(lang === 'en' ? 'TOP CARD DRAWN' : 'ডেক থেকে কার্ড তোলা হলো', 256, 238, 420);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

function createProceduralBoardTexture(
  lang: Language = 'bn',
  propertyOwners: Record<number, string> = {},
  players: Player[] = [],
  mortgaged: Record<number, boolean> = {}
): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const outerPad = 34;
  const innerSize = size - outerPad * 2;
  const cornerPx = Math.round(innerSize * (CORNER_SIZE / BOARD_SIZE));
  const tilePx = (innerSize - cornerPx * 2) / 9;

  // 1. Deep Green Outer Rim with gold hairline
  ctx.fillStyle = '#0f2916';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, size - 28, size - 28);

  // 2. Nostalgic Bangladeshi Monopoly Green Surface
  ctx.fillStyle = '#8be08b';
  ctx.fillRect(outerPad, outerPad, innerSize, innerSize);

  // Subtle paper grain noise
  ctx.fillStyle = 'rgba(20, 83, 45, 0.045)';
  for (let i = 0; i < 6000; i++) {
    ctx.fillRect(Math.random() * size, Math.random() * size, 4, 4);
  }

  // 3. Inner Field with soft vintage radial vignette
  const fieldStart = outerPad + cornerPx;
  const fieldSize = innerSize - cornerPx * 2;
  const fieldGrad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    fieldSize * 0.12,
    size / 2,
    size / 2,
    fieldSize * 0.72
  );
  fieldGrad.addColorStop(0, '#85e085');
  fieldGrad.addColorStop(1, '#70cf70');
  ctx.fillStyle = fieldGrad;
  ctx.fillRect(fieldStart, fieldStart, fieldSize, fieldSize);

  // Decorative inner geometric corners
  ctx.strokeStyle = 'rgba(15, 41, 22, 0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(fieldStart + 20, fieldStart + 20, fieldSize - 40, fieldSize - 40);

  // Center Fold Crease
  ctx.strokeStyle = 'rgba(15, 41, 22, 0.22)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(size / 2, outerPad);
  ctx.lineTo(size / 2, size - outerPad);
  ctx.stroke();

  // 4. Center Diagonal Banner
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-Math.PI / 4);

  // Drop shadow behind banner
  ctx.fillStyle = 'rgba(5, 20, 10, 0.32)';
  ctx.fillRect(-472, -94, 970, 216);

  ctx.fillStyle = '#0f2916';
  ctx.fillRect(-485, -108, 970, 216);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-475, -98, 950, 196);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(-462, -85, 924, 170);

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 5;
  ctx.strokeRect(-450, -73, 900, 146);

  if (lang === 'en') {
    ctx.fillStyle = '#fde047';
    ctx.font = '900 68px "Noto Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BANGLA MONOPOLY', 0, -14, 880);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px "Noto Sans", sans-serif';
    ctx.fillText('THE FUN GAME OF GETTING RICH • BANGLADESH', 0, 44, 880);

    // Card box - Community Chest (Pink)
    ctx.fillStyle = '#db2777';
    ctx.fillRect(-430, -445, 340, 200);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(-420, -435, 320, 180);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px sans-serif';
    ctx.fillText('COMMUNITY CHEST', -260, -345, 290);

    // Card box - Chance (Dark Green)
    ctx.fillStyle = '#14532d';
    ctx.fillRect(90, 245, 340, 200);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    ctx.strokeRect(100, 255, 320, 180);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 38px sans-serif';
    ctx.fillText('CHANCE', 260, 345, 290);
  } else {
    ctx.fillStyle = '#fde047';
    ctx.font = '900 76px "Noto Sans Bengali", "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ধনী হবার মজার খেলা', 0, -14, 880);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 36px "Noto Sans Bengali", "Hind Siliguri", sans-serif';
    ctx.fillText('বাংলা মনোপলি • বাংলাদেশ', 0, 44, 880);

    // Card box - ভাগ্য পরীক্ষা (Pink)
    ctx.fillStyle = '#db2777';
    ctx.fillRect(-430, -445, 340, 200);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(-420, -435, 320, 180);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px "Noto Sans Bengali", sans-serif';
    ctx.fillText('ভাগ্য পরীক্ষা', -260, -345, 290);

    // Card box - সুযোগ গ্রহণ (Dark Green)
    ctx.fillStyle = '#14532d';
    ctx.fillRect(90, 245, 340, 200);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    ctx.strokeRect(100, 255, 320, 180);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 40px "Noto Sans Bengali", sans-serif';
    ctx.fillText('সুযোগ গ্রহণ', 260, 345, 290);
  }
  ctx.restore();

  // Helper for guaranteed zero-overflow ultra-bold text
  const drawFittedBoardText = (
    text: string,
    x: number,
    y: number,
    maxW: number,
    preferredSize: number,
    minSize: number,
    fontWeight: string,
    fontFamily: string
  ) => {
    let size = preferredSize;
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    const measured = ctx.measureText(text).width;
    if (measured > maxW && measured > 0) {
      size = Math.max(minSize, Math.floor(preferredSize * (maxW / measured)));
      ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    }
    ctx.fillText(text, x, y, maxW);
  };

  // 5. Edge Tiles
  const drawEdgeTile = (
    tile: (typeof BOARD_TILES)[0],
    cx: number,
    cy: number,
    w: number,
    h: number,
    rotRad: number
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotRad);

    const ownerId = propertyOwners[tile.id];
    const owner = ownerId ? players.find((p) => p.id === ownerId) : null;
    const isMortgaged = Boolean(mortgaged[tile.id]);
    const displayName = lang === 'en' && tile.shortEn ? tile.shortEn : tile.short;
    const fontFam =
      lang === 'en'
        ? 'sans-serif'
        : '"Hind Siliguri", "Noto Sans Bengali", sans-serif';
    const maxTextW = w - 16;

    if (owner) {
      // Sleek Modern Owned Card Style: Dark slate-indigo card + Solid Owner-Color Rounded Top Header + Hidden Price + Bottom Circular Crest Badge
      ctx.fillStyle = '#0f2916';
      ctx.fillRect(-w / 2, -h / 2, w, h);

      const cardX = -w / 2 + 4;
      const cardY = -h / 2 + 4;
      const cardW = w - 8;
      const cardH = h - 18;

      const cardGrad = ctx.createLinearGradient(0, cardY, 0, cardY + cardH);
      cardGrad.addColorStop(0, isMortgaged ? '#1f2937' : '#2b3352');
      cardGrad.addColorStop(1, isMortgaged ? '#111827' : '#181e34');

      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 16);
      ctx.fillStyle = cardGrad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = isMortgaged ? 'rgba(148,163,184,0.4)' : 'rgba(255,255,255,0.22)';
      ctx.stroke();

      // Solid Rounded Owner-Color Top Header Cap
      const capH = Math.round(h * 0.30);
      ctx.beginPath();
      ctx.roundRect(cardX + 1, cardY + 1, cardW - 2, capH, 14);
      ctx.fillStyle = isMortgaged ? '#475569' : owner.color;
      ctx.fill();

      // Soft Gloss Highlight on Upper Cap
      const capGloss = ctx.createLinearGradient(0, cardY + 1, 0, cardY + capH * 0.55);
      capGloss.addColorStop(0, 'rgba(255,255,255,0.28)');
      capGloss.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.beginPath();
      ctx.roundRect(cardX + 2, cardY + 2, cardW - 4, capH * 0.55, [13, 13, 6, 6]);
      ctx.fillStyle = capGloss;
      ctx.fill();

      // Crisp Bold White City / Space Name (NO PRICE after purchase!)
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = isMortgaged ? '#cbd5e1' : '#ffffff';
      ctx.textAlign = 'center';

      if (tile.type === 'RAILROAD' || tile.type === 'UTILITY') {
        ctx.font = '900 32px serif';
        ctx.fillText(tile.type === 'RAILROAD' ? '🚂' : tile.id === 12 ? '💡' : '🚰', 0, -10);
        const words = displayName.split(' ');
        if (words.length > 1) {
          drawFittedBoardText(words[0], 0, 26, maxTextW, 24, 17, '900', fontFam);
          drawFittedBoardText(words.slice(1).join(' '), 0, 52, maxTextW, 24, 17, '900', fontFam);
        } else {
          drawFittedBoardText(displayName, 0, 36, maxTextW, 26, 18, '900', fontFam);
        }
      } else {
        const words = displayName.split(' ');
        if (words.length > 1) {
          drawFittedBoardText(words[0], 0, 2, maxTextW, 28, 19, '900', fontFam);
          drawFittedBoardText(words.slice(1).join(' '), 0, 36, maxTextW, 28, 19, '900', fontFam);
        } else {
          drawFittedBoardText(displayName, 0, 18, maxTextW, 30, 20, '900', fontFam);
        }
      }
      ctx.restore();

      if (isMortgaged) {
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.roundRect(-42, 48, 84, 22, 8);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.font = `900 13px ${fontFam}`;
        ctx.fillText(lang === 'en' ? 'MORTGAGED' : 'বন্ধক', 0, 60, 76);
      }

      // Centered Bottom Circular Emblem Badge (White outer disc + Street-Group Color Ring + Owner Car Icon)
      const badgeY = h / 2 - 22;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 2;
      ctx.beginPath();
      ctx.arc(0, badgeY, 21, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, badgeY, 16, 0, Math.PI * 2);
      ctx.strokeStyle = isMortgaged ? '#64748b' : tile.color || owner.color;
      ctx.lineWidth = 4.5;
      ctx.stroke();

      ctx.fillStyle = isMortgaged ? '#e11d48' : owner.color;
      ctx.beginPath();
      ctx.arc(0, badgeY, 12.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 15px sans-serif';
      ctx.fillText(isMortgaged ? '🔒' : getTokenMeta(owner.token).icon, 0, badgeY + 1);
      ctx.textBaseline = 'alphabetic';

      ctx.restore();
      return;
    }

    // Unowned Tile: Crisp Mint Felt + Street Band + Dark Bold City Name + Price
    ctx.fillStyle = '#9be89b';
    ctx.fillRect(-w / 2, -h / 2, w, h);

    // Subtle top/left highlight inside tile
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);

    ctx.strokeStyle = '#0f2916';
    ctx.lineWidth = 4;
    ctx.strokeRect(-w / 2, -h / 2, w, h);

    if (tile.type === 'PROPERTY') {
      const bandH = h * 0.24;
      ctx.fillStyle = tile.color;
      ctx.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, bandH);
      ctx.strokeStyle = '#0f2916';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2 + bandH);
      ctx.lineTo(w / 2, -h / 2 + bandH);
      ctx.stroke();

      ctx.fillStyle = '#021a0d';
      ctx.textAlign = 'center';
      const words = displayName.split(' ');
      if (words.length > 1) {
        drawFittedBoardText(words[0], 0, -h / 2 + bandH + 38, maxTextW, 28, 19, '900', fontFam);
        drawFittedBoardText(words.slice(1).join(' '), 0, -h / 2 + bandH + 70, maxTextW, 28, 19, '900', fontFam);
      } else {
        drawFittedBoardText(displayName, 0, -h / 2 + bandH + 54, maxTextW, 30, 20, '900', fontFam);
      }

      ctx.fillStyle = '#021a0d';
      drawFittedBoardText(`৳${tile.price}`, 0, h / 2 - 20, maxTextW, 32, 22, '900', '"Hind Siliguri", sans-serif');
    } else {
      ctx.fillStyle = '#021a0d';
      ctx.textAlign = 'center';
      const nonPropName =
        tile.type === 'CHANCE'
          ? (lang === 'en' ? 'Chance' : 'সুযোগ গ্রহণ')
          : tile.type === 'CHEST'
          ? (lang === 'en' ? 'Chest' : 'ভাগ্য পরীক্ষা')
          : displayName;

      const npWords = nonPropName.split(' ');
      if (npWords.length > 1 && nonPropName.length > 8) {
        drawFittedBoardText(npWords[0], 0, -h / 2 + 32, maxTextW, 25, 18, '900', fontFam);
        drawFittedBoardText(npWords.slice(1).join(' '), 0, -h / 2 + 60, maxTextW, 25, 18, '900', fontFam);
      } else {
        drawFittedBoardText(nonPropName, 0, -h / 2 + 40, maxTextW, 27, 19, '900', fontFam);
      }

      if (tile.type === 'CHANCE') {
        ctx.fillStyle = '#dc2626';
        ctx.font = '900 82px serif';
        ctx.fillText('?', 0, 30);
      } else if (tile.type === 'CHEST') {
        ctx.fillStyle = '#db2777';
        ctx.font = '900 82px serif';
        ctx.fillText('🧰', 0, 28);
      } else if (tile.type === 'RAILROAD') {
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 66px serif';
        ctx.fillText('🚂', 0, 24);
        ctx.fillStyle = '#021a0d';
        drawFittedBoardText('৳200', 0, h / 2 - 20, maxTextW, 30, 22, '900', '"Hind Siliguri", sans-serif');
      } else if (tile.type === 'UTILITY') {
        ctx.font = '900 66px serif';
        ctx.fillText(tile.id === 12 ? '💡' : '🚰', 0, 24);
        ctx.fillStyle = '#021a0d';
        drawFittedBoardText('৳150', 0, h / 2 - 20, maxTextW, 30, 22, '900', '"Hind Siliguri", sans-serif');
      } else if (tile.type === 'TAX') {
        ctx.font = '900 60px serif';
        ctx.fillText(tile.id === 4 ? '💰' : '💍', 0, 22);
        ctx.fillStyle = '#021a0d';
        drawFittedBoardText(`৳${tile.price}`, 0, h / 2 - 20, maxTextW, 30, 22, '900', '"Hind Siliguri", sans-serif');
      }
    }
    ctx.restore();
  };

  for (let i = 1; i < 40; i++) {
    if (i % 10 === 0) continue;
    const tile = BOARD_TILES[i];
    if (i < 10) {
      const cx = size - outerPad - cornerPx - (i - 0.5) * tilePx;
      const cy = size - outerPad - cornerPx / 2;
      drawEdgeTile(tile, cx, cy, tilePx, cornerPx, 0);
    } else if (i < 20) {
      const cx = outerPad + cornerPx / 2;
      const cy = size - outerPad - cornerPx - (i - 10.5) * tilePx;
      drawEdgeTile(tile, cx, cy, tilePx, cornerPx, Math.PI / 2);
    } else if (i < 30) {
      const cx = outerPad + cornerPx + (i - 20.5) * tilePx;
      const cy = outerPad + cornerPx / 2;
      drawEdgeTile(tile, cx, cy, tilePx, cornerPx, Math.PI);
    } else {
      const cx = size - outerPad - cornerPx / 2;
      const cy = outerPad + cornerPx + (i - 30.5) * tilePx;
      drawEdgeTile(tile, cx, cy, tilePx, cornerPx, -Math.PI / 2);
    }
  }

  // 6. Corners
  const drawCorner = (x: number, y: number, drawFn: () => void) => {
    ctx.save();
    ctx.fillStyle = '#9be89b';
    ctx.fillRect(x, y, cornerPx, cornerPx);
    ctx.strokeStyle = '#0f2916';
    ctx.lineWidth = 5;
    ctx.strokeRect(x, y, cornerPx, cornerPx);
    ctx.translate(x + cornerPx / 2, y + cornerPx / 2);
    drawFn();
    ctx.restore();
  };

  // Tile 0: Bottom-right
  drawCorner(size - outerPad - cornerPx, size - outerPad - cornerPx, () => {
    ctx.fillStyle = '#021a0d';
    ctx.textAlign = 'center';
    drawFittedBoardText(
      lang === 'en' ? 'COLLECT ৳200 PASSING' : 'পার হলে ৳২০০ পাবেন',
      0,
      -70,
      cornerPx - 24,
      25,
      18,
      '900',
      lang === 'en' ? 'sans-serif' : '"Noto Sans Bengali", sans-serif'
    );
    ctx.fillStyle = '#b91c1c';
    ctx.font = lang === 'en' ? '900 58px sans-serif' : '900 48px "Noto Sans Bengali", sans-serif';
    ctx.fillText(lang === 'en' ? 'GO' : 'যাত্রা শুরু', 0, -4, cornerPx - 20);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-65, 58, 125, 18);
    ctx.beginPath();
    ctx.moveTo(-92, 67);
    ctx.lineTo(-55, 42);
    ctx.lineTo(-55, 92);
    ctx.closePath();
    ctx.fill();
  });

  // Tile 10: Bottom-left
  drawCorner(outerPad, size - outerPad - cornerPx, () => {
    const box = cornerPx * 0.62;
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(cornerPx / 2 - box, -cornerPx / 2, box, box);
    ctx.strokeStyle = '#0f2916';
    ctx.lineWidth = 4;
    ctx.strokeRect(cornerPx / 2 - box, -cornerPx / 2, box, box);
    ctx.fillStyle = '#0f172a';
    for (let b = 1; b <= 4; b++) {
      ctx.fillRect(cornerPx / 2 - box + b * (box / 5), -cornerPx / 2 + 12, 6, box - 24);
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    drawFittedBoardText(
      lang === 'en' ? 'IN JAIL' : 'জেলের ভিতরে',
      cornerPx / 2 - box / 2,
      -cornerPx / 2 + box / 2 + 10,
      box - 16,
      26,
      18,
      '900',
      lang === 'en' ? 'sans-serif' : '"Noto Sans Bengali", sans-serif'
    );

    ctx.fillStyle = '#021a0d';
    drawFittedBoardText(
      lang === 'en' ? 'JUST VISITING' : 'পরিদর্শন',
      0,
      cornerPx / 2 - 20,
      cornerPx - 24,
      26,
      18,
      '900',
      lang === 'en' ? 'sans-serif' : '"Noto Sans Bengali", sans-serif'
    );
  });

  // Tile 20: Top-left
  drawCorner(outerPad, outerPad, () => {
    ctx.rotate((3 * Math.PI) / 4);
    ctx.font = '700 70px serif';
    ctx.textAlign = 'center';
    ctx.fillText('🪑', 0, -12);
    ctx.fillStyle = '#b91c1c';
    drawFittedBoardText(
      lang === 'en' ? 'FREE PARKING' : 'বিশ্রামাগার',
      0,
      64,
      cornerPx - 20,
      36,
      24,
      '900',
      lang === 'en' ? 'sans-serif' : '"Noto Sans Bengali", sans-serif'
    );
  });

  // Tile 30: Top-right
  drawCorner(size - outerPad - cornerPx, outerPad, () => {
    ctx.rotate((-3 * Math.PI) / 4);
    ctx.font = '700 70px serif';
    ctx.textAlign = 'center';
    ctx.fillText('👮', 0, -12);
    ctx.fillStyle = '#1e3a8a';
    drawFittedBoardText(
      lang === 'en' ? 'GO TO JAIL!' : 'জেলে যাও!',
      0,
      64,
      cornerPx - 20,
      38,
      24,
      '900',
      lang === 'en' ? 'sans-serif' : '"Noto Sans Bengali", sans-serif'
    );
  });

  ctx.strokeStyle = '#0f2916';
  ctx.lineWidth = 6;
  ctx.strokeRect(outerPad, outerPad, innerSize, innerSize);
  ctx.strokeRect(fieldStart, fieldStart, fieldSize, fieldSize);

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 16;
  return texture;
}

function createDieFaceTexture(num: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(c);

  const g = ctx.createRadialGradient(64, 64, 16, 64, 64, 80);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#f1f5f9');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 122, 122);

  const pips: Record<number, number[][]> = {
    1: [[64, 64]],
    2: [[34, 34], [94, 94]],
    3: [[34, 34], [64, 64], [94, 94]],
    4: [[34, 34], [94, 34], [34, 94], [94, 94]],
    5: [[34, 34], [94, 34], [64, 64], [34, 94], [94, 94]],
    6: [[34, 30], [94, 30], [34, 64], [94, 64], [34, 98], [94, 98]],
  };

  ctx.fillStyle = num === 1 ? '#dc2626' : '#0f172a';
  (pips[num] || []).forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 11.5, 0, Math.PI * 2);
    ctx.fill();
  });
  return new THREE.CanvasTexture(c);
}

function getDiceRotationForValue(val: number): THREE.Euler {
  switch (val) {
    case 1: return new THREE.Euler(0, 0, 0);
    case 6: return new THREE.Euler(Math.PI, 0, 0);
    case 2: return new THREE.Euler(-Math.PI / 2, 0, 0);
    case 5: return new THREE.Euler(Math.PI / 2, 0, 0);
    case 3: return new THREE.Euler(0, 0, Math.PI / 2);
    case 4: return new THREE.Euler(0, 0, -Math.PI / 2);
    default: return new THREE.Euler(0, 0, 0);
  }
}

function buildTokenMesh(tokenType: PlayerTokenType, colorHex: string): THREE.Group {
  const group = new THREE.Group();
  const kind = normalizeCarToken(tokenType);

  // Glossy automotive clearcoat body paint in player's exact color
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.16,
    metalness: 0.48,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
  });
  const glowRingMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.35,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.14, metalness: 0.92 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.18, metalness: 0.85 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.72, metalness: 0.12 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.18, metalness: 0.88 });
  const darkBaseMat = new THREE.MeshStandardMaterial({ color: '#0b1324', roughness: 0.38, metalness: 0.4 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, metalness: 0.25 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0f172a',
    emissive: '#38bdf8',
    emissiveIntensity: 0.12,
    roughness: 0.08,
    metalness: 0.85,
    clearcoat: 1.0,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fde047',
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  // Sleek Obsidian Pedestal with glowing Player-Color Perimeter Halo
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.54, 0.07, 24), darkBaseMat);
  pedestal.position.y = 0.035;
  const colorHalo = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.035, 10, 28), glowRingMat);
  colorHalo.rotation.x = Math.PI / 2;
  colorHalo.position.y = 0.07;
  group.add(pedestal, colorHalo);

  // Separate suspended carBody group so the car can pitch/squat on launch & brake while pedestal stays planted
  const carBody = new THREE.Group();
  group.add(carBody);
  const wheels: THREE.Group[] = [];

  const addWheel = (wx: number, wy: number, wz: number, r = 0.13, w = 0.09) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), tireMat);
    tire.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.016, 12), rimMat);
    rim.rotation.x = Math.PI / 2;
    const spokeA = new THREE.Mesh(new THREE.BoxGeometry(r * 1.12, 0.024, w + 0.022), darkBaseMat);
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.024, r * 1.12, w + 0.022), darkBaseMat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.24, r * 0.24, w + 0.028, 8), glowRingMat);
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(tire, rim, spokeA, spokeB, hub);
    carBody.add(wheelGroup);
    wheels.push(wheelGroup);
  };

  const addLightsAndBumpers = (frontX: number, rearX: number, bodyW: number, lightY: number) => {
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, bodyW + 0.04), chromeMat);
    fBumper.position.set(frontX + 0.02, 0.19, 0);
    const rBumper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, bodyW + 0.04), chromeMat);
    rBumper.position.set(rearX - 0.02, 0.19, 0);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, bodyW * 0.44), chromeMat);
    grille.position.set(frontX + 0.015, lightY - 0.02, 0);
    carBody.add(fBumper, rBumper, grille);

    [-bodyW * 0.34, bodyW * 0.34].forEach((lz) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.11), headlightMat);
      hl.position.set(frontX + 0.015, lightY, lz);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.065, 0.12), taillightMat);
      tl.position.set(rearX - 0.015, lightY + 0.01, lz);
      carBody.add(hl, tl);
    });
  };

  if (kind === 'sports') {
    // 1. Low-slung Super Sports GT with racing stripe & rear wing spoiler
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.20, 0.54), bodyMat);
    lowerBody.position.y = 0.27;
    const frontHood = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.50), bodyMat);
    frontHood.position.set(0.32, 0.30, 0);
    frontHood.rotation.z = -0.14;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.19, 0.42), bodyMat);
    cabin.position.set(-0.08, 0.45, 0);
    const glassCabin = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.13, 0.44), glassMat);
    glassCabin.position.set(-0.06, 0.44, 0);
    [-0.07, 0.07].forEach((sz) => {
      const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.015, 0.055), stripeMat);
      hoodStripe.position.set(0.30, 0.378, sz);
      hoodStripe.rotation.z = -0.14;
      const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.015, 0.055), stripeMat);
      roofStripe.position.set(-0.08, 0.55, sz);
      carBody.add(hoodStripe, roofStripe);
    });
    [-0.17, 0.17].forEach((pz) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.03), darkBaseMat);
      pylon.position.set(-0.46, 0.43, pz);
      carBody.add(pylon);
    });
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.54), bodyMat);
    wing.position.set(-0.48, 0.51, 0);
    wing.rotation.z = 0.18;
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.04, 0.56), darkBaseMat);
    splitter.position.set(0.53, 0.17, 0);
    carBody.add(lowerBody, frontHood, cabin, glassCabin, wing, splitter);
    addLightsAndBumpers(0.53, -0.53, 0.52, 0.27);
    addWheel(0.30, 0.19, 0.27, 0.125, 0.095);
    addWheel(-0.30, 0.19, 0.27, 0.13, 0.105);
    addWheel(0.30, 0.19, -0.27, 0.125, 0.095);
    addWheel(-0.30, 0.19, -0.27, 0.13, 0.105);
  } else if (kind === 'suv') {
    // 2. Luxury 4x4 SUV with roof rack rails & rear spare tire
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.26, 0.56), bodyMat);
    chassis.position.y = 0.34;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.25, 0.50), bodyMat);
    cabin.position.set(-0.14, 0.58, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.52), glassMat);
    glass.position.set(-0.14, 0.57, 0);
    [-0.19, 0.19].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.04), chromeMat);
      rail.position.set(-0.15, 0.725, rz);
      carBody.add(rail);
    });
    const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 16), tireMat);
    spareTire.rotation.z = Math.PI / 2;
    spareTire.position.set(-0.53, 0.42, 0);
    const spareCap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.09, 12), bodyMat);
    spareCap.rotation.z = Math.PI / 2;
    spareCap.position.set(-0.54, 0.42, 0);
    [-0.29, 0.29].forEach((sz) => {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.06), chromeMat);
      step.position.set(0, 0.20, sz);
      carBody.add(step);
    });
    carBody.add(chassis, cabin, glass, spareTire, spareCap);
    addLightsAndBumpers(0.51, -0.51, 0.54, 0.35);
    addWheel(0.32, 0.22, 0.28, 0.15, 0.10);
    addWheel(-0.30, 0.22, 0.28, 0.15, 0.10);
    addWheel(0.32, 0.22, -0.28, 0.15, 0.10);
    addWheel(-0.30, 0.22, -0.28, 0.15, 0.10);
  } else if (kind === 'roadster') {
    // 3. Open-Top Convertible Roadster with dual headrests & chrome roll hoops
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.21, 0.52), bodyMat);
    hull.position.y = 0.27;
    const interior = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), darkBaseMat);
    interior.position.set(-0.06, 0.365, 0);
    const windshieldFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.19, 0.46), chromeMat);
    windshieldFrame.position.set(0.16, 0.46, 0);
    windshieldFrame.rotation.z = 0.35;
    const windshieldGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.42), glassMat);
    windshieldGlass.position.set(0.16, 0.46, 0);
    windshieldGlass.rotation.z = 0.35;
    [-0.11, 0.11].forEach((hz) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.13), new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.45 }));
      seat.position.set(-0.18, 0.43, hz);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 8, 16, Math.PI), chromeMat);
      hoop.rotation.y = Math.PI / 2;
      hoop.position.set(-0.24, 0.45, hz);
      carBody.add(seat, hoop);
    });
    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.54), chromeMat);
    sideTrim.position.y = 0.28;
    carBody.add(hull, interior, windshieldFrame, windshieldGlass, sideTrim);
    addLightsAndBumpers(0.51, -0.51, 0.50, 0.28);
    addWheel(0.31, 0.19, 0.265, 0.125, 0.09);
    addWheel(-0.31, 0.19, 0.265, 0.125, 0.09);
    addWheel(0.31, 0.19, -0.265, 0.125, 0.09);
    addWheel(-0.31, 0.19, -0.265, 0.125, 0.09);
  } else if (kind === 'pickup') {
    // 4. Muscular 4x4 Pickup Truck with open cargo bed & chrome roll-bar
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.24, 0.56), bodyMat);
    chassis.position.y = 0.33;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.50), bodyMat);
    cab.position.set(0.04, 0.56, 0);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.17, 0.52), glassMat);
    cabGlass.position.set(0.04, 0.56, 0);
    const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.46), darkBaseMat);
    bedFloor.position.set(-0.33, 0.44, 0);
    [-0.24, 0.24].forEach((bz) => {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, 0.05), bodyMat);
      sideWall.position.set(-0.33, 0.47, bz);
      const bedRail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.035), chromeMat);
      bedRail.position.set(-0.33, 0.535, bz);
      carBody.add(sideWall, bedRail);
    });
    const rollBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.44), chromeMat);
    rollBar.position.set(-0.18, 0.56, 0);
    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.34), chromeMat);
    bullBar.position.set(0.56, 0.30, 0);
    carBody.add(chassis, cab, cabGlass, bedFloor, rollBar, bullBar);
    addLightsAndBumpers(0.54, -0.54, 0.54, 0.35);
    addWheel(0.34, 0.22, 0.285, 0.15, 0.105);
    addWheel(-0.33, 0.22, 0.285, 0.15, 0.105);
    addWheel(0.34, 0.22, -0.285, 0.15, 0.105);
    addWheel(-0.33, 0.22, -0.285, 0.15, 0.105);
  } else if (kind === 'hyper') {
    // 5. Royal Wedge Hypercar with gold aero crest, dorsal fin & LED light bar
    const wedge = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.18, 0.58), bodyMat);
    wedge.position.y = 0.25;
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.48, 8), glassMat);
    canopy.rotation.z = Math.PI / 2;
    canopy.scale.set(0.75, 1, 1.35);
    canopy.position.set(0.02, 0.39, 0);
    [-0.27, 0.27].forEach((sz) => {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.06), goldMat);
      blade.position.set(-0.12, 0.27, sz);
      carBody.add(blade);
    });
    const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.03), bodyMat);
    dorsal.position.set(-0.32, 0.42, 0);
    const rearWing = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.035, 0.56), goldMat);
    rearWing.position.set(-0.50, 0.45, 0);
    const noseCrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.10), goldMat);
    noseCrest.position.set(0.34, 0.345, 0);
    carBody.add(wedge, canopy, dorsal, rearWing, noseCrest);
    addLightsAndBumpers(0.55, -0.55, 0.55, 0.25);
    addWheel(0.33, 0.19, 0.285, 0.13, 0.105);
    addWheel(-0.32, 0.19, 0.285, 0.135, 0.115);
    addWheel(0.33, 0.19, -0.285, 0.13, 0.105);
    addWheel(-0.32, 0.19, -0.285, 0.135, 0.115);
  } else {
    // 6. Classic City Sedan (default 'car') — sculpted bonnet, saloon roof, chrome beltline
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.23, 0.52), bodyMat);
    chassis.position.y = 0.29;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.44), bodyMat);
    cabin.position.set(-0.04, 0.51, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, 0.46), glassMat);
    glass.position.set(-0.04, 0.50, 0);
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.36), chromeMat);
    roofTrim.position.set(-0.04, 0.625, 0);
    const beltline = new THREE.Mesh(new THREE.BoxGeometry(1.03, 0.03, 0.535), chromeMat);
    beltline.position.y = 0.34;
    carBody.add(chassis, cabin, glass, roofTrim, beltline);
    addLightsAndBumpers(0.51, -0.51, 0.50, 0.30);
    addWheel(0.30, 0.195, 0.265, 0.13, 0.095);
    addWheel(-0.30, 0.195, 0.265, 0.13, 0.095);
    addWheel(0.30, 0.195, -0.265, 0.13, 0.095);
    addWheel(-0.30, 0.195, -0.265, 0.13, 0.095);
  }

  group.userData = {
    carBody,
    wheels,
    headlightMat,
    taillightMat,
    colorHex,
  };

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}

function createPoliceSideDecalTexture(lang: Language = 'bn'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, 256, 96);

    // Police side crest badge
    ctx.beginPath();
    ctx.arc(46, 48, 28, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#facc15';
    ctx.stroke();

    ctx.fillStyle = '#0369a1';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 46, 49);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px "Noto Sans Bengali", "Inter", sans-serif';
    ctx.fillText(lang === 'en' ? 'POLICE' : 'পুলিশ', 158, 52, 165);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

function buildPoliceCarMesh(lang: Language = 'bn') {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const policeBlueMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#0284c7',
      roughness: 0.16,
      metalness: 0.45,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
    })
  );
  const darkBaseMat = track(
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.35 })
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.14, metalness: 0.92 })
  );
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      emissive: '#1e293b',
      emissiveIntensity: 0.25,
      roughness: 0.08,
      metalness: 0.85,
      clearcoat: 1.0,
    })
  );
  const tireMat = track(
    new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.72, metalness: 0.12 })
  );
  const rimMat = track(
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.18, metalness: 0.88 })
  );
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fef9c3',
      emissive: '#fde047',
      emissiveIntensity: 1.5,
      roughness: 0.15,
    })
  );
  const taillightMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#dc2626',
      emissiveIntensity: 1.0,
      roughness: 0.2,
    })
  );
  const redLightMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#dc2626',
      emissiveIntensity: 2.4,
      roughness: 0.12,
    })
  );
  const blueLightMat = track(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#2563eb',
      emissiveIntensity: 2.4,
      roughness: 0.12,
    })
  );

  const carBody = new THREE.Group();
  group.add(carBody);

  // Bangladesh Police Pickup SUV Body (Double-cab + enclosed canopy matching photo)
  const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 0.24, 0.62)), policeBlueMat);
  chassis.position.y = 0.34;
  const frontHood = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.14, 0.56)), policeBlueMat);
  frontHood.position.set(0.41, 0.40, 0);
  frontHood.rotation.z = -0.14;
  const cab = new THREE.Mesh(track(new THREE.BoxGeometry(0.50, 0.26, 0.56)), policeBlueMat);
  cab.position.set(0.08, 0.57, 0);
  const cabGlass = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.18, 0.58)), glassMat);
  cabGlass.position.set(0.08, 0.56, 0);
  const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.25, 0.56)), policeBlueMat);
  canopy.position.set(-0.37, 0.56, 0);
  const canopyGlass = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.13, 0.58)), glassMat);
  canopyGlass.position.set(-0.37, 0.57, 0);

  // Roof rails & side step boards & front steel bull bar
  [-0.21, 0.21].forEach((rz) => {
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.035, 0.035)), darkBaseMat);
    rail.position.set(-0.14, 0.71, rz);
    carBody.add(rail);
  });
  [-0.33, 0.33].forEach((sz) => {
    const step = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.04, 0.07)), chromeMat);
    step.position.set(-0.02, 0.19, sz);
    carBody.add(step);
  });
  const bullBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.16, 0.40)), chromeMat);
  bullBar.position.set(0.64, 0.33, 0);
  const fBumper = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.08, 0.65)), darkBaseMat);
  fBumper.position.set(0.60, 0.23, 0);
  const rBumper = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.08, 0.65)), darkBaseMat);
  rBumper.position.set(-0.62, 0.23, 0);

  // Police door decals ("পুলিশ" / "POLICE" + star crest on both sides)
  const sideTex = track(createPoliceSideDecalTexture(lang));
  const sideMat = track(
    new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.25, metalness: 0.15 })
  );
  const decalGeo = track(new THREE.PlaneGeometry(0.56, 0.19));
  const rightDecal = new THREE.Mesh(decalGeo, sideMat);
  rightDecal.position.set(-0.05, 0.34, 0.314);
  const leftDecal = new THREE.Mesh(decalGeo, sideMat);
  leftDecal.rotation.y = Math.PI;
  leftDecal.position.set(-0.05, 0.34, -0.314);
  carBody.add(rightDecal, leftDecal);

  // Headlights & Taillights
  [-0.20, 0.20].forEach((lz) => {
    const hl = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.08, 0.12)), headlightMat);
    hl.position.set(0.60, 0.35, lz);
    const tl = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.08, 0.12)), taillightMat);
    tl.position.set(-0.61, 0.37, lz);
    carBody.add(hl, tl);
  });

  // Roof Red & Blue Lightbar (prominent flashing beacon on top!)
  const barBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.04, 0.56)), chromeMat);
  barBase.position.set(0.08, 0.72, 0);
  const redPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.13, 0.24)), redLightMat);
  redPod.position.set(0.08, 0.79, -0.16);
  const midSpeaker = new THREE.Mesh(track(new THREE.BoxGeometry(0.17, 0.11, 0.08)), chromeMat);
  midSpeaker.position.set(0.08, 0.78, 0);
  const bluePod = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.13, 0.24)), blueLightMat);
  bluePod.position.set(0.08, 0.79, 0.16);

  const haloGeo = track(new THREE.SphereGeometry(0.27, 12, 12));
  const redHaloMat = track(
    new THREE.MeshBasicMaterial({
      color: '#ff2a2a',
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    })
  );
  const blueHaloMat = track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    })
  );
  const redHalo = new THREE.Mesh(haloGeo, redHaloMat);
  redHalo.position.set(0.08, 0.82, -0.16);
  const blueHalo = new THREE.Mesh(haloGeo, blueHaloMat);
  blueHalo.position.set(0.08, 0.82, 0.16);

  const sirenLight = new THREE.PointLight(0xef4444, 5.0, 8.0);
  sirenLight.position.set(0.08, 1.15, 0);

  carBody.add(
    chassis,
    frontHood,
    cab,
    cabGlass,
    canopy,
    canopyGlass,
    bullBar,
    fBumper,
    rBumper,
    barBase,
    redPod,
    midSpeaker,
    bluePod,
    redHalo,
    blueHalo,
    sirenLight
  );

  // 4 Rugged SUV Wheels
  const wheels: THREE.Group[] = [];
  const tireGeo = track(new THREE.CylinderGeometry(0.165, 0.165, 0.11, 16));
  const rimGeo = track(new THREE.CylinderGeometry(0.095, 0.095, 0.122, 12));
  [
    [0.37, 0.21, 0.315],
    [-0.37, 0.21, 0.315],
    [0.37, 0.21, -0.315],
    [-0.37, 0.21, -0.315],
  ].forEach(([wx, wy, wz]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    wg.add(tire, rim);
    carBody.add(wg);
    wheels.push(wg);
  });

  group.scale.set(1.26, 1.26, 1.26);
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== redHalo && o !== blueHalo) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    group,
    carBody,
    wheels,
    redLightMat,
    blueLightMat,
    redHalo,
    blueHalo,
    sirenLight,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function buildHouseMesh(ownerColor?: string): THREE.Group {
  const g = new THREE.Group();

  // Owner-colored plinth foundation so even houses match the buyer's car color
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.065, 0.43),
    new THREE.MeshStandardMaterial({
      color: ownerColor || '#fef9c3',
      emissive: ownerColor || '#000000',
      emissiveIntensity: ownerColor ? 0.22 : 0,
      roughness: 0.28,
      metalness: 0.32,
    })
  );
  base.position.y = 0.032;

  // Warm ivory villa walls matching deed-paper theme
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.25, 0.33),
    new THREE.MeshStandardMaterial({ color: '#fffbeb', roughness: 0.38 })
  );
  body.position.y = 0.185;

  // Emerald-jade pitched Bangla roof with gold trim fascia
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(0.30, 0.22, 4),
    new THREE.MeshStandardMaterial({
      color: '#059669',
      emissive: '#064e3b',
      emissiveIntensity: 0.18,
      roughness: 0.32,
    })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.40;

  const roofTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.41, 0.035, 0.39),
    new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.72 })
  );
  roofTrim.position.y = 0.315;

  // Small terracotta chimney on roof slope
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.11, 0.06),
    new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.5 })
  );
  chimney.position.set(0.11, 0.41, -0.07);

  // Teak front door facing outward (+Z)
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.15, 0.03),
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.45 })
  );
  door.position.set(0, 0.135, 0.165);

  // Warm glowing side & front windows
  const winMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#facc15',
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const frontWinL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.025), winMat);
  frontWinL.position.set(-0.10, 0.21, 0.165);
  const frontWinR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.025), winMat);
  frontWinR.position.set(0.10, 0.21, 0.165);
  const sideWinL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.08, 0.11), winMat);
  sideWinL.position.set(-0.175, 0.21, 0);
  const sideWinR = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.08, 0.11), winMat);
  sideWinR.position.set(0.175, 0.21, 0);

  g.add(base, body, roofTrim, roof, chimney, door, frontWinL, frontWinR, sideWinL, sideWinR);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

function buildHotelMesh(ownerColor?: string): THREE.Group {
  const g = new THREE.Group();

  // Owner-colored stepped foundation so hotel matches buyer's car color
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(1.14, 0.085, 0.60),
    new THREE.MeshStandardMaterial({
      color: ownerColor || '#fde68a',
      emissive: ownerColor || '#000000',
      emissiveIntensity: ownerColor ? 0.25 : 0,
      roughness: 0.26,
      metalness: 0.35,
    })
  );
  plinth.position.y = 0.042;

  // Grand crimson center tower + warm cream corner pilasters
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.44, 0.46),
    new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.22,
      roughness: 0.3,
    })
  );
  body.position.y = 0.30;

  const wingCrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.54, 0.50),
    new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.32 })
  );
  wingCrest.position.y = 0.35;

  // Brushed gold cornice roof trim
  const roofTrim = new THREE.Mesh(
    new THREE.BoxGeometry(1.04, 0.07, 0.52),
    new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.22, metalness: 0.8 })
  );
  roofTrim.position.y = 0.55;

  const centerRoof = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.08, 0.54),
    new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.35 })
  );
  centerRoof.position.y = 0.64;

  // Shahi golden palace dome & tall spire
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 16, 12),
    new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.18, metalness: 0.82 })
  );
  dome.position.y = 0.74;
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(0.045, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.18, metalness: 0.88 })
  );
  spire.position.y = 0.96;

  // Gold grand entrance canopy (+Z front)
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.04, 0.14),
    new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.7 })
  );
  canopy.position.set(0, 0.22, 0.28);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.16, 0.03),
    new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 0.45 })
  );
  door.position.set(0, 0.16, 0.255);

  // Illuminated hotel windows across wings
  const winMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#facc15',
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  [-0.36, -0.22, 0.22, 0.36].forEach((wx) => {
    const wTop = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.49), winMat);
    wTop.position.set(wx, 0.41, 0);
    const wBot = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.49), winMat);
    wBot.position.set(wx, 0.24, 0);
    g.add(wTop, wBot);
  });
  [-0.14, 0, 0.14].forEach((wx) => {
    const wCenter = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 0.52), winMat);
    wCenter.position.set(wx, 0.44, 0);
    g.add(wCenter);
  });

  g.add(plinth, body, wingCrest, roofTrim, centerRoof, dome, spire, canopy, door);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

const BoardCanvas3D = forwardRef<BoardCanvas3DHandle, BoardCanvas3DProps>(
  ({ state, onTileClick, cameraPreset, lang = 'bn' }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const boardMeshRef = useRef<THREE.Mesh | null>(null);
    const deckMaterialsRef = useRef<{ chance?: THREE.MeshStandardMaterial; chest?: THREE.MeshStandardMaterial }>({});
    const topCardMeshesRef = useRef<{ chance?: THREE.Mesh; chest?: THREE.Mesh }>({});
    const diceMeshesRef = useRef<THREE.Mesh[]>([]);
    const pawnMeshesRef = useRef<Record<string, THREE.Group>>({});
    const buildingObjsRef = useRef<THREE.Object3D[]>([]);
    const prevHousesRef = useRef<Record<number, number>>({});
    const activeHaloRef = useRef<THREE.Mesh | null>(null);
    const hoverFrameRef = useRef<THREE.LineLoop | null>(null);
    const potGroupRef = useRef<THREE.Group | null>(null);
    const particlesRef = useRef<ParticleItem[]>([]);
    const ringWavesRef = useRef<RingWaveItem[]>([]);
    const cameraLerpRef = useRef<{
      active: boolean;
      pos: THREE.Vector3;
      target: THREE.Vector3;
    }>({
      active: false,
      pos: new THREE.Vector3(0, 23.5, 25.5),
      target: new THREE.Vector3(0, 0, 1.0),
    });
    const userOrbitedRef = useRef<boolean>(false);

    const isRollingAnimRef = useRef<boolean>(false);
    const isMovingAnimRef = useRef<boolean>(false);
    const introDriveRef = useRef<{ active: boolean; startTime: number; duration: number; playedBrake?: boolean } | null>(null);
    const victorySpinRef = useRef<{ playerId: string; startTime: number; duration: number; lastSpark: number } | null>(null);
    const prevStartedRef = useRef<boolean>(state.started);
    const cameraPresetRef = useRef<CameraPresetType>(cameraPreset);
    const stateRef = useRef<GameState>(state);
    const langRef = useRef<Language>(lang);
    const onTileClickRef = useRef<(tileId: number) => void>(onTileClick);

    cameraPresetRef.current = cameraPreset;
    stateRef.current = state;
    langRef.current = lang;
    onTileClickRef.current = onTileClick;

    const spawnTileBurst = (tileId: number, effect: BoardEffectType, accentColor?: string) => {
      const scene = sceneRef.current;
      if (!scene) return;
      const origin = getTileWorldPosition(tileId);
      const customHex = accentColor ? new THREE.Color(accentColor).getHex() : null;

      // Expanding ring wave on the tile (color-matched to buyer's car when purchasing!)
      const ringColor =
        effect === 'jail'
          ? 0xef4444
          : effect === 'buy'
          ? (customHex ?? 0x22c55e)
          : effect === 'victory'
          ? 0xfacc15
          : 0xfde047;

      const waveGeo = new THREE.RingGeometry(0.35, 0.56, 28);
      const waveMat = new THREE.MeshBasicMaterial({
        color: ringColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      });
      const wave = new THREE.Mesh(waveGeo, waveMat);
      wave.rotation.x = -Math.PI / 2;
      wave.position.set(origin.x, 0.32, origin.z);
      scene.add(wave);
      ringWavesRef.current.push({
        mesh: wave,
        life: 0,
        maxLife: 0.65,
        maxScale: effect === 'jackpot' || effect === 'victory' ? 4.5 : 2.8,
      });

      // 3D particles (coins, confetti, sparkles)
      const count =
        effect === 'victory' ? 48 : effect === 'jackpot' ? 28 : effect === 'buy' ? 22 : 12;
      const palette =
        effect === 'jail'
          ? [0xef4444, 0xf97316, 0x3b82f6]
          : effect === 'buy'
          ? [customHex ?? 0x22c55e, 0xfacc15, 0xffffff]
          : effect === 'victory'
          ? [0xfacc15, 0x22c55e, 0xdc2626, 0x38bdf8, 0xf472b6]
          : [0xfacc15, 0xfde047, 0x4ade80];

      for (let i = 0; i < count; i++) {
        const isCoin = effect === 'coins' || effect === 'jackpot';
        const geo = isCoin
          ? new THREE.CylinderGeometry(0.13, 0.13, 0.04, 10)
          : new THREE.BoxGeometry(0.14, 0.14, 0.06);
        const mat = new THREE.MeshStandardMaterial({
          color: palette[i % palette.length],
          roughness: 0.25,
          metalness: isCoin ? 0.8 : 0.2,
          transparent: true,
          opacity: 1,
        });
        const pMesh = new THREE.Mesh(geo, mat);
        pMesh.position.set(
          origin.x + (Math.random() - 0.5) * 0.8,
          0.5 + Math.random() * 0.4,
          origin.z + (Math.random() - 0.5) * 0.8
        );
        scene.add(pMesh);

        const speed = effect === 'victory' ? 7 + Math.random() * 5 : 4.2 + Math.random() * 3.2;
        const a = Math.random() * Math.PI * 2;
        const horiz = effect === 'victory' ? 2.8 : 1.6;

        particlesRef.current.push({
          mesh: pMesh,
          vel: new THREE.Vector3(
            Math.cos(a) * Math.random() * horiz,
            speed,
            Math.sin(a) * Math.random() * horiz
          ),
          rotVel: new THREE.Vector3(
            (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 14
          ),
          life: 0,
          maxLife: effect === 'victory' ? 2.1 : 1.15,
          gravity: 11.5,
        });
      }
    };

    const spawnExhaustPuff = (
      carX: number,
      carZ: number,
      rotY: number,
      tintColor = '#e2e8f0',
      count = 1
    ) => {
      const scene = sceneRef.current;
      if (!scene || particlesRef.current.length > 95) return;
      // Rear bumper is along car local -X -> rotated by rotY: dx = -cos(rotY)*0.58, dz = sin(rotY)*0.58
      const backX = -Math.cos(rotY) * 0.58;
      const backZ = Math.sin(rotY) * 0.58;
      for (let i = 0; i < count; i++) {
        const geo = new THREE.SphereGeometry(0.08 + Math.random() * 0.04, 7, 7);
        const mat = new THREE.MeshStandardMaterial({
          color: tintColor,
          roughness: 0.85,
          transparent: true,
          opacity: 0.72,
        });
        const puff = new THREE.Mesh(geo, mat);
        puff.position.set(
          carX + backX + (Math.random() - 0.5) * 0.16,
          0.44 + Math.random() * 0.08,
          carZ + backZ + (Math.random() - 0.5) * 0.16
        );
        scene.add(puff);
        particlesRef.current.push({
          mesh: puff,
          vel: new THREE.Vector3(
            backX * (1.2 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.35,
            0.55 + Math.random() * 0.45,
            backZ * (1.2 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.35
          ),
          rotVel: new THREE.Vector3(0, 0, 0),
          life: 0,
          maxLife: 0.42 + Math.random() * 0.18,
          gravity: -1.1,
        });
      }
    };

    const spawnCarRing = (x: number, z: number, colorHex: string, maxScale = 2.0) => {
      const scene = sceneRef.current;
      if (!scene) return;
      const wave = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.46, 24),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(colorHex).getHex(),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        })
      );
      wave.rotation.x = -Math.PI / 2;
      wave.position.set(x, 0.31, z);
      scene.add(wave);
      ringWavesRef.current.push({
        mesh: wave,
        life: 0,
        maxLife: 0.48,
        maxScale,
      });
    };

    useImperativeHandle(ref, () => ({
      rollDice(d1: number, d2: number, onComplete?: () => void) {
        if (isRollingAnimRef.current || diceMeshesRef.current.length < 2) return;
        isRollingAnimRef.current = true;
        soundEngine.playDiceRoll();

        const startTime = performance.now();
        const duration = 900;
        const targets = [getDiceRotationForValue(d1), getDiceRotationForValue(d2)];
        const baseX = [-1.15, 1.15];
        const baseZ = [0.75, 0.85];
        const scatterX = [(Math.random() - 0.5) * 0.45, (Math.random() - 0.5) * 0.45];
        const scatterZ = [(Math.random() - 0.5) * 0.45, (Math.random() - 0.5) * 0.45];

        let finished = false;
        let safetyTimer: ReturnType<typeof setTimeout> | null = null;

        const finishRoll = () => {
          if (finished) return;
          finished = true;
          if (safetyTimer) clearTimeout(safetyTimer);
          diceMeshesRef.current.forEach((die, idx) => {
            die.position.set(baseX[idx] + scatterX[idx], 0.8, baseZ[idx] + scatterZ[idx]);
            die.rotation.copy(targets[idx]);
          });
          isRollingAnimRef.current = false;
          if (onComplete) onComplete();
        };

        if (typeof document !== 'undefined' && document.hidden) {
          safetyTimer = setTimeout(finishRoll, 60);
          return;
        }

        safetyTimer = setTimeout(finishRoll, duration + 280);

        const step = (now: number) => {
          if (finished) return;
          if (typeof document !== 'undefined' && document.hidden) {
            finishRoll();
            return;
          }
          const t = Math.min(1, (now - startTime) / duration);
          const ease = 1 - Math.pow(1 - t, 3);

          // Realistic double-bounce parabola: main toss (0..0.75) + secondary bounce (0.75..1.0)
          let bounceY = 0.8;
          if (t < 0.75) {
            const p = t / 0.75;
            bounceY = 0.8 + Math.sin(p * Math.PI) * 4.5;
          } else {
            const p = (t - 0.75) / 0.25;
            bounceY = 0.8 + Math.sin(p * Math.PI) * 0.85;
          }

          diceMeshesRef.current.forEach((die, idx) => {
            die.position.y = bounceY + (idx === 1 && t < 0.75 ? Math.sin(t * 7) * 0.15 : 0);
            die.position.x = THREE.MathUtils.lerp(baseX[idx], baseX[idx] + scatterX[idx], ease);
            die.position.z = THREE.MathUtils.lerp(baseZ[idx], baseZ[idx] + scatterZ[idx], ease);

            if (t < 0.80) {
              die.rotation.x += 0.30 + idx * 0.06;
              die.rotation.y += 0.24;
              die.rotation.z += 0.21;
            } else {
              const snapT = (t - 0.80) / 0.20;
              die.rotation.x = THREE.MathUtils.lerp(die.rotation.x, targets[idx].x, snapT);
              die.rotation.y = THREE.MathUtils.lerp(die.rotation.y, targets[idx].y, snapT);
              die.rotation.z = THREE.MathUtils.lerp(die.rotation.z, targets[idx].z, snapT);
            }
          });

          if (t < 1) {
            requestAnimationFrame(step);
          } else {
            finishRoll();
          }
        };
        requestAnimationFrame(step);
      },

      animatePawnHop(
        playerId: string,
        totalSteps: number,
        onStepPassedGo?: () => void,
        onComplete?: () => void
      ) {
        if (totalSteps === 0) {
          if (onComplete) onComplete();
          return;
        }
        introDriveRef.current = null;
        isMovingAnimRef.current = true;
        const dir = totalSteps > 0 ? 1 : -1;
        const absSteps = Math.abs(totalSteps);

        const latestPlayers = stateRef.current.players;
        const playerIdx = latestPlayers.findIndex((p) => p.id === playerId);
        const player = latestPlayers[playerIdx];
        if (!player) {
          isMovingAnimRef.current = false;
          if (onComplete) onComplete();
          return;
        }

        const startPos = player.position;
        const angle = (playerIdx / Math.max(1, latestPlayers.length)) * Math.PI * 2;
        const waypoints: { tile: number; x: number; z: number; rot: number }[] = [];
        const mesh = pawnMeshesRef.current[playerId];

        const initTarget = getTileWorldPosition(startPos);
        const initRad = getTokenOffsetRadius(startPos);
        waypoints.push({
          tile: startPos,
          x: mesh ? mesh.position.x : initTarget.x + Math.cos(angle) * initRad,
          z: mesh ? mesh.position.z : initTarget.z + Math.sin(angle) * initRad,
          rot: mesh ? mesh.rotation.y : getTileTravelRotation(startPos),
        });
        for (let k = 1; k <= absSteps; k++) {
          const tileK = (startPos + k * dir + 400) % 40;
          const posK = getTileWorldPosition(tileK);
          const radK = getTokenOffsetRadius(tileK);
          waypoints.push({
            tile: tileK,
            x: posK.x + Math.cos(angle) * radK,
            z: posK.z + Math.sin(angle) * radK,
            rot: getTileTravelRotation(tileK),
          });
        }

        const carData = (mesh?.userData || {}) as {
          carBody?: THREE.Group;
          wheels?: THREE.Group[];
          headlightMat?: THREE.MeshStandardMaterial;
          taillightMat?: THREE.MeshStandardMaterial;
        };

        let crossedSteps = 0;
        let finished = false;
        let safetyTimer: ReturnType<typeof setTimeout> | null = null;

        const resetCarPose = () => {
          if (carData.carBody) {
            carData.carBody.position.y = 0;
            carData.carBody.rotation.set(0, 0, 0);
          }
          if (carData.headlightMat) carData.headlightMat.emissiveIntensity = 0.9;
          if (carData.taillightMat) carData.taillightMat.emissiveIntensity = 0.85;
        };

        const finishMove = () => {
          if (finished) return;
          finished = true;
          if (safetyTimer) clearTimeout(safetyTimer);
          for (let s = crossedSteps + 1; s < absSteps; s++) {
            const wp = waypoints[s];
            if (dir > 0 && wp && wp.tile === 0) {
              spawnTileBurst(0, 'coins');
              if (onStepPassedGo) onStepPassedGo();
            }
          }
          const finalWp = waypoints[absSteps];
          if (mesh && finalWp) {
            mesh.position.set(finalWp.x, 0.28, finalWp.z);
            mesh.rotation.y = getTileTravelRotation(finalWp.tile);
            mesh.scale.set(1, 1, 1);
            resetCarPose();
          }
          isMovingAnimRef.current = false;
          if (onComplete) onComplete();
        };

        if (typeof document !== 'undefined' && document.hidden) {
          safetyTimer = setTimeout(finishMove, 60);
          return;
        }

        const START_DUR = 220;
        const DRIVE_DUR = Math.max(240, absSteps * 130);
        const END_DUR = 260;
        const TOTAL_DUR = START_DUR + DRIVE_DUR + END_DUR;

        safetyTimer = setTimeout(finishMove, TOTAL_DUR + 700);

        // Kick off Starting Ignition Sequence
        soundEngine.playCarStart();
        if (mesh) {
          spawnCarRing(waypoints[0].x, waypoints[0].z, player.color, 1.9);
          spawnExhaustPuff(waypoints[0].x, waypoints[0].z, waypoints[0].rot, '#fde68a', 3);
        }

        let startedCruise = false;
        let startedBrake = false;
        let prevProgress = 0;
        const animStart = performance.now();

        const stepCar = (now: number) => {
          if (finished) return;
          if (typeof document !== 'undefined' && document.hidden) {
            finishMove();
            return;
          }

          const elapsed = now - animStart;

          if (!mesh) {
            if (elapsed < START_DUR + DRIVE_DUR) {
              const p = Math.min(absSteps, ((elapsed - START_DUR) / DRIVE_DUR) * absSteps);
              while (dir > 0 && crossedSteps + 1 <= Math.floor(p) && crossedSteps + 1 < absSteps) {
                crossedSteps++;
                if (waypoints[crossedSteps]?.tile === 0) {
                  spawnTileBurst(0, 'coins');
                  if (onStepPassedGo) onStepPassedGo();
                }
              }
              requestAnimationFrame(stepCar);
            } else {
              finishMove();
            }
            return;
          }

          if (elapsed < START_DUR) {
            // PHASE 1: STARTING ANIMATION (Engine Rev, Squat & Headlight Flare)
            const sT = elapsed / START_DUR;
            if (carData.carBody) {
              carData.carBody.position.y = Math.sin(sT * Math.PI * 10) * 0.012;
              carData.carBody.rotation.z = Math.sin(sT * Math.PI) * 0.08 * dir;
              carData.carBody.rotation.x = 0;
            }
            if (carData.headlightMat) carData.headlightMat.emissiveIntensity = 1.95;
            if (carData.taillightMat) carData.taillightMat.emissiveIntensity = 0.7;
            if (carData.wheels) {
              carData.wheels.forEach((w) => {
                w.rotation.z -= 0.07 * dir;
              });
            }
            requestAnimationFrame(stepCar);
          } else if (elapsed < START_DUR + DRIVE_DUR) {
            // PHASE 2: RUNNING ANIMATION (Smooth Track Cruising, Spinning Wheels, Corner Steering)
            if (!startedCruise) {
              startedCruise = true;
              soundEngine.playCarDriveTick();
            }
            const tau = (elapsed - START_DUR) / DRIVE_DUR;
            const u = 0.45 * tau + 0.55 * ((1 - Math.cos(tau * Math.PI)) / 2);
            const progress = Math.min(absSteps, u * absSteps);
            const segIdx = Math.min(absSteps - 1, Math.floor(progress));
            const segFrac = progress - segIdx;

            const wpA = waypoints[segIdx];
            const wpB = waypoints[segIdx + 1];

            // Position & Asphalt Road Ripple
            const curX = THREE.MathUtils.lerp(wpA.x, wpB.x, segFrac);
            const curZ = THREE.MathUtils.lerp(wpA.z, wpB.z, segFrac);
            mesh.position.set(curX, 0.28, curZ);

            // Smooth Corner Steering Heading + Body Lean
            const rotDelta = ((wpB.rot - wpA.rot + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            const curRot = wpA.rot + rotDelta * segFrac;
            mesh.rotation.y = curRot;

            if (carData.carBody) {
              carData.carBody.position.y = Math.abs(Math.sin(progress * Math.PI * 2)) * 0.014;
              carData.carBody.rotation.z = -0.028 * dir;
              carData.carBody.rotation.x = THREE.MathUtils.clamp(rotDelta * 0.16, -0.085, 0.085);
            }
            if (carData.headlightMat) carData.headlightMat.emissiveIntensity = 1.65;
            if (carData.taillightMat) carData.taillightMat.emissiveIntensity = 0.85;

            // Spin all 4 wheels cleanly matching distance covered
            const deltaProg = Math.max(0, progress - prevProgress);
            prevProgress = progress;
            if (carData.wheels && deltaProg > 0) {
              const wheelSpin = deltaProg * 9.5 * dir;
              carData.wheels.forEach((w) => {
                w.rotation.z -= wheelSpin;
              });
            }

            // Tile Checkpoint Pulses, Exhaust Puffs & GO Bonus
            const reachedTileIdx = Math.floor(progress);
            while (crossedSteps < reachedTileIdx) {
              crossedSteps++;
              if (crossedSteps < absSteps) {
                soundEngine.playCarDriveTick();
                spawnExhaustPuff(curX, curZ, curRot, '#cbd5e1', 1);
                if (dir > 0 && waypoints[crossedSteps]?.tile === 0) {
                  spawnTileBurst(0, 'coins');
                  if (onStepPassedGo) onStepPassedGo();
                }
              }
            }

            requestAnimationFrame(stepCar);
          } else if (elapsed < TOTAL_DUR) {
            // PHASE 3: ENDING ANIMATION (Braking Dive, Red Tail Lights & Arrival Ring)
            const finalWp = waypoints[absSteps];
            if (!startedBrake) {
              startedBrake = true;
              soundEngine.playCarBrake();
              mesh.position.set(finalWp.x, 0.28, finalWp.z);
              mesh.rotation.y = getTileTravelRotation(finalWp.tile);
              spawnCarRing(finalWp.x, finalWp.z, player.color, 2.3);
              spawnExhaustPuff(finalWp.x, finalWp.z, mesh.rotation.y, '#f8fafc', 3);
            }
            const eT = (elapsed - START_DUR - DRIVE_DUR) / END_DUR;
            if (carData.carBody) {
              carData.carBody.position.y = 0;
              carData.carBody.rotation.x = 0;
              // Crisp springy brake weight transfer dive & rebound
              carData.carBody.rotation.z =
                -0.095 * dir * Math.sin(eT * Math.PI * 1.45) * (1 - eT);
            }
            if (carData.headlightMat) carData.headlightMat.emissiveIntensity = 1.1;
            if (carData.taillightMat) carData.taillightMat.emissiveIntensity = 2.6;
            if (carData.wheels) {
              carData.wheels.forEach((w) => {
                w.rotation.z -= (1 - eT) * 0.04 * dir;
              });
            }
            requestAnimationFrame(stepCar);
          } else {
            finishMove();
          }
        };

        requestAnimationFrame(stepCar);
      },

      setCameraPreset(preset: CameraPresetType) {
        if (!cameraRef.current || !controlsRef.current) return;
        cameraPresetRef.current = preset;
        userOrbitedRef.current = false;
        controlsRef.current.enabled = true;
        const container = containerRef.current;
        const w = container?.clientWidth || window.innerWidth || 1024;
        const h = container?.clientHeight || window.innerHeight || 768;
        const aspect = w / Math.max(1, h);

        if (preset === 'classic' || preset === 'top') {
          const pose = getResponsiveCameraPose(preset, w, h);
          cameraLerpRef.current = {
            active: true,
            pos: pose.pos,
            target: pose.target,
          };
        } else if (preset === 'follow') {
          const latest = stateRef.current;
          const targetPlayer = latest.players[latest.turnIndex] || latest.players[0];
          if (targetPlayer) {
            const mesh = pawnMeshesRef.current[targetPlayer.id];
            if (mesh) {
              const followDist = aspect < 1 ? 13 : 9.5;
              cameraLerpRef.current = {
                active: true,
                pos: new THREE.Vector3(
                  mesh.position.x,
                  mesh.position.y + followDist,
                  mesh.position.z + followDist
                ),
                target: mesh.position.clone(),
              };
            }
          }
        }
      },

      triggerTileEffect(tileId: number, effect: BoardEffectType, accentColor?: string) {
        spawnTileBurst(tileId, effect, accentColor);
        if (effect === 'victory' && !victorySpinRef.current) {
          const winner = stateRef.current.players.find((p) => !p.bankrupt);
          if (winner) {
            victorySpinRef.current = {
              playerId: winner.id,
              startTime: performance.now(),
              duration: 3200,
              lastSpark: 0,
            };
          }
        }
      },

      animateCardDraw(deckType: 'CHANCE' | 'CHEST', onComplete?: () => void) {
        const scene = sceneRef.current;
        if (!scene) {
          if (onComplete) onComplete();
          return;
        }
        if (typeof document !== 'undefined' && document.hidden) {
          setTimeout(() => onComplete?.(), 40);
          return;
        }

        const isChance = deckType === 'CHANCE';
        const deckOrigin = isChance
          ? new THREE.Vector3(4.22, 0.606, 0.59)
          : new THREE.Vector3(-4.22, 0.606, -0.59);
        const topCardMesh = isChance
          ? topCardMeshesRef.current.chance
          : topCardMeshesRef.current.chest;

        if (topCardMesh) {
          topCardMesh.visible = false;
        }

        // Expanding glow ring on deck top + sparkle burst
        spawnCarRing(deckOrigin.x, deckOrigin.z, isChance ? '#facc15' : '#f472b6', 3.2);
        const sparkPalette = isChance ? [0x22c55e, 0xfacc15, 0xffffff] : [0xec4899, 0xfbcfe8, 0xfde047];
        for (let i = 0; i < 14; i++) {
          const geo = new THREE.BoxGeometry(0.11, 0.11, 0.05);
          const mat = new THREE.MeshStandardMaterial({
            color: sparkPalette[i % sparkPalette.length],
            roughness: 0.25,
            metalness: 0.3,
            transparent: true,
            opacity: 1,
          });
          const sp = new THREE.Mesh(geo, mat);
          sp.position.set(
            deckOrigin.x + (Math.random() - 0.5) * 1.4,
            deckOrigin.y + 0.12 + Math.random() * 0.25,
            deckOrigin.z + (Math.random() - 0.5) * 1.0
          );
          scene.add(sp);
          const angle = Math.random() * Math.PI * 2;
          particlesRef.current.push({
            mesh: sp,
            vel: new THREE.Vector3(
              Math.cos(angle) * (1.2 + Math.random() * 1.6),
              3.5 + Math.random() * 2.8,
              Math.sin(angle) * (1.2 + Math.random() * 1.6)
            ),
            rotVel: new THREE.Vector3(
              (Math.random() - 0.5) * 12,
              (Math.random() - 0.5) * 12,
              (Math.random() - 0.5) * 12
            ),
            life: 0,
            maxLife: 0.85,
            gravity: 7.5,
          });
        }

        // Build temporary 3D flying top card matching exact deck card geometry
        const flyingCard = new THREE.Group();
        const curLang = langRef.current;

        const slabGeo = new THREE.BoxGeometry(3.4, 0.055, 2.0);
        const slabMat = new THREE.MeshStandardMaterial({
          color: isChance ? 0x14532d : 0xbe185d,
          roughness: 0.36,
          metalness: 0.1,
        });
        const slabMesh = new THREE.Mesh(slabGeo, slabMat);
        slabMesh.castShadow = true;
        flyingCard.add(slabMesh);

        const backTex = createCardTopTexture(deckType, curLang);
        const backPlaneGeo = new THREE.PlaneGeometry(3.38, 1.98);
        const backPlaneMat = new THREE.MeshStandardMaterial({
          map: backTex,
          roughness: 0.32,
          metalness: 0.14,
        });
        const backPlane = new THREE.Mesh(backPlaneGeo, backPlaneMat);
        backPlane.rotation.x = -Math.PI / 2;
        backPlane.position.y = 0.03;
        flyingCard.add(backPlane);

        const revealTex = createCardBackRevealTexture(deckType, curLang);
        const revealPlaneGeo = new THREE.PlaneGeometry(3.38, 1.98);
        const revealPlaneMat = new THREE.MeshStandardMaterial({
          map: revealTex,
          roughness: 0.28,
          metalness: 0.16,
          emissive: new THREE.Color(isChance ? 0x064e3b : 0x831843),
          emissiveIntensity: 0.25,
        });
        const revealPlane = new THREE.Mesh(revealPlaneGeo, revealPlaneMat);
        revealPlane.rotation.x = Math.PI / 2;
        revealPlane.position.y = -0.03;
        flyingCard.add(revealPlane);

        flyingCard.position.copy(deckOrigin);
        flyingCard.rotation.set(0, Math.PI / 4, 0);
        scene.add(flyingCard);

        let finished = false;
        let safetyTimer: ReturnType<typeof setTimeout> | null = null;
        const DURATION = 660;
        const targetPos = new THREE.Vector3(0, 7.6, 3.6);
        const startPos = deckOrigin.clone();
        const midPos = new THREE.Vector3(deckOrigin.x * 0.65, 3.2, deckOrigin.z * 0.65 + 0.8);

        const cleanupAndDone = () => {
          if (finished) return;
          finished = true;
          if (safetyTimer) clearTimeout(safetyTimer);
          scene.remove(flyingCard);
          slabGeo.dispose();
          slabMat.dispose();
          backPlaneGeo.dispose();
          backTex.dispose();
          backPlaneMat.dispose();
          revealPlaneGeo.dispose();
          revealTex.dispose();
          revealPlaneMat.dispose();
          if (topCardMesh) {
            topCardMesh.visible = true;
          }
          if (onComplete) onComplete();
        };

        safetyTimer = setTimeout(cleanupAndDone, DURATION + 450);

        const startTime = performance.now();
        const stepCard = (now: number) => {
          if (finished) return;
          if (typeof document !== 'undefined' && document.hidden) {
            cleanupAndDone();
            return;
          }
          const t = Math.min(1, (now - startTime) / DURATION);

          if (t < 0.28) {
            // Phase 1: Peel & lift smoothly off the top of the deck
            const u = t / 0.28;
            const ease = 1 - Math.pow(1 - u, 2);
            flyingCard.position.lerpVectors(startPos, midPos, ease);
            flyingCard.rotation.y = (Math.PI / 4) * (1 - ease * 0.4);
            flyingCard.rotation.x = -0.35 * ease;
            const sc = 1 + 0.16 * ease;
            flyingCard.scale.set(sc, sc, sc);
          } else if (t < 0.84) {
            // Phase 2: Glide to center spotlight & flip 180° around X toward camera
            const u = (t - 0.28) / 0.56;
            const ease = 1 - Math.pow(1 - u, 3);
            flyingCard.position.lerpVectors(midPos, targetPos, ease);
            flyingCard.position.y += Math.sin(u * Math.PI) * 1.1;
            flyingCard.rotation.y = (Math.PI / 4) * 0.6 * (1 - ease);
            flyingCard.rotation.x = -0.35 + (-2.19 + 0.35) * ease;
            const sc = 1.16 + 0.56 * ease;
            flyingCard.scale.set(sc, sc, sc);
          } else {
            // Phase 3: Hold upright facing camera & gentle spotlight pulse before CardModal takes over
            const u = (t - 0.84) / 0.16;
            flyingCard.position.copy(targetPos);
            flyingCard.rotation.set(-2.19, 0, 0);
            const sc = 1.72 + 0.1 * Math.sin(u * Math.PI);
            flyingCard.scale.set(sc, sc, sc);
            revealPlaneMat.emissiveIntensity = 0.25 + 0.3 * u;
          }

          if (t < 1) {
            requestAnimationFrame(stepCard);
          } else {
            cleanupAndDone();
          }
        };

        requestAnimationFrame(stepCard);
      },

      animatePoliceEscort(playerId: string, fromTile: number, onComplete?: () => void) {
        const scene = sceneRef.current;
        if (!scene) {
          if (onComplete) onComplete();
          return;
        }
        if (typeof document !== 'undefined' && document.hidden) {
          setTimeout(() => onComplete?.(), 50);
          return;
        }

        isMovingAnimRef.current = true;
        const playerMesh = pawnMeshesRef.current[playerId];
        const fromWorld = getTileWorldPosition(fromTile);
        const startPos = playerMesh
          ? playerMesh.position.clone()
          : new THREE.Vector3(fromWorld.x, 0.28, fromWorld.z);
        startPos.y = 0.28;

        const jailWorld = getTileWorldPosition(10);
        const jailDropPos = new THREE.Vector3(jailWorld.x + 0.18, 0.28, jailWorld.z - 0.18);

        // If already next to Jail, sweep from the side curb
        const effectiveStart =
          startPos.distanceTo(jailDropPos) < 1.2
            ? new THREE.Vector3(jailWorld.x + 6.0, 0.28, jailWorld.z - 1.2)
            : startPos;

        // Curve midpoint pushed clear of the central card decks & dice
        const mid = effectiveStart.clone().add(jailDropPos).multiplyScalar(0.5);
        const delta = jailDropPos.clone().sub(effectiveStart);
        const perp = new THREE.Vector3(-delta.z, 0, delta.x).normalize();
        if (mid.length() < 7.2) {
          const optA = mid.clone().addScaledVector(perp, 6.2);
          const optB = mid.clone().addScaledVector(perp, -6.2);
          mid.copy(optA.length() >= optB.length() ? optA : optB);
        }
        mid.y = 0.28;

        const curve = new THREE.QuadraticBezierCurve3(effectiveStart, mid, jailDropPos);
        const tan0 = curve.getTangentAt(0).normalize();
        const tan1 = curve.getTangentAt(1).normalize();

        const police = buildPoliceCarMesh(langRef.current);
        const approachOffset = new THREE.Vector3(-tan0.z, 0, tan0.x).normalize();
        const policeEntryPos = effectiveStart
          .clone()
          .addScaledVector(tan0, 2.5)
          .addScaledVector(approachOffset, 2.2);
        const policeHitchPos = effectiveStart.clone().addScaledVector(tan0, 1.48);

        police.group.position.copy(policeEntryPos);
        police.group.rotation.y = Math.atan2(-tan0.z, tan0.x);
        scene.add(police.group);

        // Sleek glowing escort tow bar connecting Police rear bumper to Player front bumper
        const towGeo = new THREE.BoxGeometry(0.055, 0.04, 1);
        const towMat = new THREE.MeshStandardMaterial({
          color: '#facc15',
          emissive: '#f59e0b',
          emissiveIntensity: 0.85,
          metalness: 0.7,
          roughness: 0.25,
        });
        const towBar = new THREE.Mesh(towGeo, towMat);
        towBar.visible = false;
        scene.add(towBar);

        const carData = (playerMesh?.userData || {}) as {
          carBody?: THREE.Group;
          wheels?: THREE.Group[];
        };

        let finished = false;
        let safetyTimer: ReturnType<typeof setTimeout> | null = null;
        const ARRIVE_DUR = 380;
        const ESCORT_DUR = 1350;
        const DROPOFF_DUR = 360;
        const TOTAL_DUR = ARRIVE_DUR + ESCORT_DUR + DROPOFF_DUR;

        let hitchBurstDone = false;
        let jailBurstDone = false;
        let prevU = 0;

        soundEngine.playPoliceEscortSiren();
        spawnCarRing(effectiveStart.x, effectiveStart.z, '#ef4444', 2.4);

        const cleanupEscort = () => {
          if (finished) return;
          finished = true;
          if (safetyTimer) clearTimeout(safetyTimer);
          scene.remove(police.group);
          scene.remove(towBar);
          towGeo.dispose();
          towMat.dispose();
          police.dispose();

          if (playerMesh) {
            playerMesh.position.copy(jailDropPos);
            playerMesh.rotation.y = getTileTravelRotation(10);
            if (carData.carBody) {
              carData.carBody.position.y = 0;
              carData.carBody.rotation.set(0, 0, 0);
            }
          }
          isMovingAnimRef.current = false;
          if (onComplete) onComplete();
        };

        safetyTimer = setTimeout(cleanupEscort, TOTAL_DUR + 650);

        const updateSirenLights = (elapsed: number) => {
          const isRedPhase = Math.floor(elapsed / 95) % 2 === 0;
          police.redLightMat.emissiveIntensity = isRedPhase ? 4.2 : 0.25;
          police.blueLightMat.emissiveIntensity = isRedPhase ? 0.25 : 4.2;
          police.redHalo.visible = isRedPhase;
          police.blueHalo.visible = !isRedPhase;
          police.sirenLight.color.setHex(isRedPhase ? 0xef4444 : 0x3b82f6);
          police.sirenLight.intensity = 5.2;
        };

        const animStart = performance.now();
        const stepEscort = (now: number) => {
          if (finished) return;
          if (typeof document !== 'undefined' && document.hidden) {
            cleanupEscort();
            return;
          }

          const elapsed = now - animStart;
          updateSirenLights(elapsed);

          if (elapsed < ARRIVE_DUR) {
            // Phase 1: Police SUV pulls up fast with flashing lights to arrest position
            const p = elapsed / ARRIVE_DUR;
            const ease = 1 - Math.pow(1 - p, 2);
            police.group.position.lerpVectors(policeEntryPos, policeHitchPos, ease);
            const lookTan = policeHitchPos.clone().sub(policeEntryPos);
            const desiredRot = Math.atan2(-tan0.z, tan0.x);
            const entryRot = lookTan.lengthSq() > 0.001 ? Math.atan2(-lookTan.z, lookTan.x) : desiredRot;
            const rotDiff = ((desiredRot - entryRot + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            police.group.rotation.y = entryRot + rotDiff * ease;
            police.wheels.forEach((w) => {
              w.rotation.z -= 0.24;
            });
            if (p > 0.85 && !hitchBurstDone) {
              hitchBurstDone = true;
              spawnCarRing(effectiveStart.x, effectiveStart.z, '#3b82f6', 2.5);
              if (playerMesh) {
                playerMesh.rotation.y = desiredRot;
              }
            }
            requestAnimationFrame(stepEscort);
          } else if (elapsed < ARRIVE_DUR + ESCORT_DUR) {
            // Phase 2: Convoy Drive — Police SUV leads & hauls Player Car straight to Jail
            const tau = (elapsed - ARRIVE_DUR) / ESCORT_DUR;
            const u = 0.4 * tau + 0.6 * ((1 - Math.cos(tau * Math.PI)) / 2);
            const pPt = curve.getPointAt(u);
            const tan = curve.getTangentAt(u).normalize();
            const heading = Math.atan2(-tan.z, tan.x);

            const leadPos = pPt.clone().addScaledVector(tan, 1.48);
            police.group.position.copy(leadPos);
            police.group.rotation.y = heading;
            police.carBody.position.y = Math.abs(Math.sin(u * Math.PI * 12)) * 0.014;

            if (playerMesh) {
              playerMesh.position.copy(pPt);
              playerMesh.rotation.y = heading;
              if (carData.carBody) {
                carData.carBody.position.y = Math.abs(Math.sin(u * Math.PI * 12 + 0.5)) * 0.012;
              }
            }

            // Hitch tow bar strictly connecting Police rear bumper to Player front bumper
            const pRear = leadPos.clone().addScaledVector(tan, -0.64);
            const cFront = pPt.clone().addScaledVector(tan, 0.50);
            pRear.y = 0.26;
            cFront.y = 0.26;
            const span = pRear.distanceTo(cFront);
            towBar.visible = true;
            towBar.position.lerpVectors(pRear, cFront, 0.5);
            towBar.scale.set(1, 1, Math.max(0.1, span));
            towBar.lookAt(pRear);

            const du = Math.max(0, u - prevU);
            prevU = u;
            const wheelSpin = du * 28;
            police.wheels.forEach((w) => {
              w.rotation.z -= wheelSpin;
            });
            if (carData.wheels) {
              carData.wheels.forEach((w) => {
                w.rotation.z -= wheelSpin;
              });
            }

            if (Math.random() < 0.28) {
              spawnExhaustPuff(leadPos.x, leadPos.z, heading, '#cbd5e1', 1);
            }
            requestAnimationFrame(stepEscort);
          } else if (elapsed < TOTAL_DUR) {
            // Phase 3: Lock-up inside Jail Tile 10 + Police SUV departs cleanly
            if (!jailBurstDone) {
              jailBurstDone = true;
              towBar.visible = false;
              spawnTileBurst(10, 'jail');
              spawnCarRing(jailDropPos.x, jailDropPos.z, '#ef4444', 3.0);
              spawnCarRing(jailDropPos.x, jailDropPos.z, '#3b82f6', 2.4);
            }
            const dp = (elapsed - ARRIVE_DUR - ESCORT_DUR) / DROPOFF_DUR;
            const ease = dp * dp;
            const departFrom = jailDropPos.clone().addScaledVector(tan1, 1.48);
            const departTo = jailDropPos.clone().addScaledVector(tan1, 3.9);
            police.group.position.lerpVectors(departFrom, departTo, ease);
            const s = 1.26 * (1 - dp * 0.96);
            police.group.scale.set(s, s, s);
            police.wheels.forEach((w) => {
              w.rotation.z -= 0.2;
            });
            requestAnimationFrame(stepEscort);
          } else {
            cleanupEscort();
          }
        };

        requestAnimationFrame(stepEscort);
      },
    }));

    // Initialize 3D WebGL Scene
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const initW = container.clientWidth || window.innerWidth || 1024;
      const initH = container.clientHeight || window.innerHeight || 768;
      const initAspect = initW / Math.max(1, initH);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#07130c');
      scene.fog = new THREE.Fog('#07130c', 85, 190);
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(44, initAspect, 0.1, 220);
      const initPose = getResponsiveCameraPose('classic', initW, initH);
      camera.position.copy(initPose.pos);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setSize(initW, initH);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.maxPolarAngle = Math.PI / 2.15;
      controls.minDistance = 8;
      controls.maxDistance = 88;
      controls.target.copy(initPose.target);
      controls.update();
      controlsRef.current = controls;

      // Cancel smooth camera preset transition if user drags manually
      controls.addEventListener('start', () => {
        cameraLerpRef.current.active = false;
        userOrbitedRef.current = true;
      });

      // Warm Modern Studio Lighting
      const amb = new THREE.AmbientLight(0xfff7ed, 0.72);
      scene.add(amb);

      const dir = new THREE.DirectionalLight(0xfffbeb, 1.15);
      dir.position.set(14, 28, 16);
      dir.castShadow = true;
      dir.shadow.mapSize.width = 2048;
      dir.shadow.mapSize.height = 2048;
      dir.shadow.radius = 2.5;
      dir.shadow.camera.near = 5;
      dir.shadow.camera.far = 75;
      const d = 22;
      dir.shadow.camera.left = -d;
      dir.shadow.camera.right = d;
      dir.shadow.camera.top = d;
      dir.shadow.camera.bottom = -d;
      scene.add(dir);

      const rimFill = new THREE.PointLight(0x6ee7b7, 0.45, 62);
      rimFill.position.set(-16, 14, -14);
      scene.add(rimFill);

      const warmAccent = new THREE.PointLight(0xfde047, 0.28, 45);
      warmAccent.position.set(12, 10, 12);
      scene.add(warmAccent);

      // 1. Full-Bleed Mahogany Tabletop + Emerald Velvet Felt Mat & Brushed Brass Frame
      const woodTex = createMahoganyWoodTexture();
      woodTex.repeat.set(5.5, 5.5);
      const tableGeo = new THREE.BoxGeometry(88, 1.4, 88);
      const tableMat = new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.42,
        metalness: 0.14,
      });
      const tableMesh = new THREE.Mesh(tableGeo, tableMat);
      tableMesh.position.y = -1.0;
      tableMesh.receiveShadow = true;
      scene.add(tableMesh);

      // Soft emerald felt under-pad cradling the board on the table
      const feltMat = new THREE.MeshStandardMaterial({
        color: '#0a2b17',
        roughness: 0.88,
        metalness: 0.02,
      });
      const feltPad = new THREE.Mesh(
        new THREE.BoxGeometry(BOARD_SIZE + 1.4, 0.12, BOARD_SIZE + 1.4),
        feltMat
      );
      feltPad.position.y = -0.26;
      feltPad.receiveShadow = true;
      scene.add(feltPad);

      // Brass bevel frame & corner caps cradling the Monopoly board
      const brassFrameMat = new THREE.MeshStandardMaterial({
        color: '#eab308',
        roughness: 0.22,
        metalness: 0.85,
      });
      const frameThickness = 0.28;
      const frameLen = BOARD_SIZE + frameThickness * 2;
      [
        [frameLen, 0.35, frameThickness, 0, -0.14, BOARD_SIZE / 2 + frameThickness / 2],
        [frameLen, 0.35, frameThickness, 0, -0.14, -BOARD_SIZE / 2 - frameThickness / 2],
        [frameThickness, 0.35, BOARD_SIZE, BOARD_SIZE / 2 + frameThickness / 2, -0.14, 0],
        [frameThickness, 0.35, BOARD_SIZE, -BOARD_SIZE / 2 - frameThickness / 2, -0.14, 0],
      ].forEach(([w, h, dep, px, py, pz]) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, dep), brassFrameMat);
        bar.position.set(px, py, pz);
        bar.receiveShadow = true;
        bar.castShadow = true;
        scene.add(bar);
      });

      const capOffset = BOARD_SIZE / 2 + frameThickness / 2;
      [
        [capOffset, capOffset],
        [-capOffset, capOffset],
        [capOffset, -capOffset],
        [-capOffset, -capOffset],
      ].forEach(([cx, cz]) => {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), brassFrameMat);
        cap.position.set(cx, -0.11, cz);
        cap.castShadow = true;
        scene.add(cap);
      });

      // 2. Bangla Monopoly Board
      const boardTex = createProceduralBoardTexture(
        langRef.current,
        stateRef.current.propertyOwners,
        stateRef.current.players,
        stateRef.current.mortgaged
      );
      const boardGeo = new THREE.BoxGeometry(BOARD_SIZE, 0.55, BOARD_SIZE);
      const sideMat = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.5 });
      const topMat = new THREE.MeshStandardMaterial({
        map: boardTex,
        roughness: 0.40,
        metalness: 0.04,
      });
      const boardMesh = new THREE.Mesh(boardGeo, [
        sideMat,
        sideMat,
        topMat,
        sideMat,
        sideMat,
        sideMat,
      ]);
      boardMesh.position.y = -0.02;
      boardMesh.receiveShadow = true;
      boardMesh.castShadow = true;
      scene.add(boardMesh);
      boardMeshRef.current = boardMesh;

      // 3. Detailed 3D Card Decks with Printed Tops
      const createCardDeck3D = (
        pos: THREE.Vector3,
        colorHex: number,
        kind: 'CHEST' | 'CHANCE',
        rotY: number
      ) => {
        const group = new THREE.Group();
        const topCardTex = createCardTopTexture(kind, lang);
        const sideCardMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45 });
        const topCardMat = new THREE.MeshStandardMaterial({ map: topCardTex, roughness: 0.4 });
        if (kind === 'CHANCE') {
          deckMaterialsRef.current.chance = topCardMat;
        } else {
          deckMaterialsRef.current.chest = topCardMat;
        }
        const count = 8;

        for (let i = 0; i < count; i++) {
          const isTop = i === count - 1;
          const hasTopGraphic = i >= count - 2;
          const card = new THREE.Mesh(
            new THREE.BoxGeometry(3.4, 0.048, 2.0),
            hasTopGraphic
              ? [sideCardMat, sideCardMat, topCardMat, sideCardMat, sideCardMat, sideCardMat]
              : sideCardMat
          );
          card.position.y = i * 0.048;
          card.rotation.y = (Math.random() - 0.5) * 0.04;
          card.castShadow = true;
          card.receiveShadow = true;
          if (isTop) {
            if (kind === 'CHANCE') {
              topCardMeshesRef.current.chance = card;
            } else {
              topCardMeshesRef.current.chest = card;
            }
          }
          group.add(card);
        }
        group.position.copy(pos);
        group.rotation.y = rotY;
        scene.add(group);
      };
      createCardDeck3D(new THREE.Vector3(4.22, 0.27, 0.59), 0x14532d, 'CHANCE', Math.PI / 4);
      createCardDeck3D(new THREE.Vector3(-4.22, 0.27, -0.59), 0xbe185d, 'CHEST', Math.PI / 4);

      // 4. Detailed 3D Banknote Bundles in a Walnut & Brass Display Tray (centered strictly inside board width)
      const trayBase = new THREE.Mesh(
        new THREE.BoxGeometry(19.6, 0.14, 1.85),
        new THREE.MeshStandardMaterial({ color: '#1f0d06', roughness: 0.48, metalness: 0.15 })
      );
      trayBase.position.set(0, -0.27, 13.75);
      trayBase.receiveShadow = true;
      trayBase.castShadow = true;
      scene.add(trayBase);

      const trayTrim = new THREE.Mesh(
        new THREE.BoxGeometry(19.75, 0.06, 1.95),
        brassFrameMat
      );
      trayTrim.position.set(0, -0.31, 13.75);
      scene.add(trayTrim);

      const bills = [
        { denom: '৳10', bg: '#cbd5e1', accent: '#1e293b' },
        { denom: '৳20', bg: '#fed7aa', accent: '#9a3412' },
        { denom: '৳50', bg: '#bbf7d0', accent: '#166534' },
        { denom: '৳100', bg: '#fef08a', accent: '#854d0e' },
        { denom: '৳200', bg: '#bae6fd', accent: '#075985' },
        { denom: '৳500', bg: '#fbcfe8', accent: '#9d174d' },
        { denom: '৳1000', bg: '#ddd6fe', accent: '#5b21b6' },
      ];

      bills.forEach((b, idx) => {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 128;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = b.bg;
        ctx.fillRect(0, 0, 256, 128);
        ctx.strokeStyle = b.accent;
        ctx.lineWidth = 8;
        ctx.strokeRect(8, 8, 240, 112);
        // Inner decorative circle seal on left
        ctx.beginPath();
        ctx.arc(42, 64, 22, 0, Math.PI * 2);
        ctx.strokeStyle = b.accent;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = b.accent;
        ctx.font = 'bold 34px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.denom, 174, 64);

        const tex = new THREE.CanvasTexture(c);
        const tMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
        const eMat = new THREE.MeshStandardMaterial({ color: b.bg, roughness: 0.65 });
        const strapMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });

        const bundle = new THREE.Group();
        const stack = new THREE.Mesh(
          new THREE.BoxGeometry(2.35, 0.28, 1.25),
          [eMat, eMat, tMat, eMat, eMat, eMat]
        );
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.295, 1.28), strapMat);
        strap.position.x = -0.26;
        bundle.add(stack, strap);
        bundle.position.set((-3 + idx) * 2.62, -0.14, 13.75);
        bundle.rotation.y = (Math.random() - 0.5) * 0.08;
        bundle.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        scene.add(bundle);
      });

      // 5. 3D Jail Bars accent on Tile 10 corner & Free Parking Golden Pot on Tile 20
      const jailPos = getTileWorldPosition(10);
      const ironMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.85, roughness: 0.25 });
      for (let b = 0; b < 4; b++) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 8), ironMat);
        bar.position.set(jailPos.x + 0.1 + b * 0.3, 0.58, jailPos.z - 1.45);
        bar.castShadow = true;
        scene.add(bar);
      }

      const potGroup = new THREE.Group();
      const parkingPos = getTileWorldPosition(20);
      potGroup.position.set(parkingPos.x, 0.30, parkingPos.z);
      const coinMat = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.85, roughness: 0.18 });
      for (let c = 0; c < 5; c++) {
        const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16), coinMat);
        coin.position.set((c % 2 === 0 ? -0.18 : 0.18), 0.04 + c * 0.07, (c < 2 ? -0.12 : 0.12));
        coin.castShadow = true;
        potGroup.add(coin);
      }
      potGroup.visible = false;
      scene.add(potGroup);
      potGroupRef.current = potGroup;

      // 6. 3D Pipped Dice
      const faceNumbers = [3, 4, 1, 6, 2, 5];
      const mats = faceNumbers.map(
        (n) => new THREE.MeshStandardMaterial({ map: createDieFaceTexture(n), roughness: 0.22 })
      );
      const dice: THREE.Mesh[] = [];
      for (let i = 0; i < 2; i++) {
        const die = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), mats);
        die.position.set(i === 0 ? -1.15 : 1.15, 0.8, 0.8);
        die.castShadow = true;
        die.receiveShadow = true;
        scene.add(die);
        dice.push(die);
      }
      diceMeshesRef.current = dice;

      // 7. Active Player Pulsing Halo Ring & Hovered Tile Selection Frame
      const haloGeo = new THREE.RingGeometry(0.50, 0.68, 28);
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });
      const haloMesh = new THREE.Mesh(haloGeo, haloMat);
      haloMesh.rotation.x = -Math.PI / 2;
      haloMesh.position.y = 0.30;
      haloMesh.visible = false;
      scene.add(haloMesh);
      activeHaloRef.current = haloMesh;

      const hoverGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.5, 0, -0.5),
        new THREE.Vector3(0.5, 0, -0.5),
        new THREE.Vector3(0.5, 0, 0.5),
        new THREE.Vector3(-0.5, 0, 0.5),
      ]);
      const hoverMat = new THREE.LineBasicMaterial({ color: 0xfde047 });
      const hoverFrame = new THREE.LineLoop(hoverGeo, hoverMat);
      hoverFrame.position.y = 0.29;
      hoverFrame.visible = false;
      scene.add(hoverFrame);
      hoverFrameRef.current = hoverFrame;

      // 8. Raycasting Tile Hover & Click Inspector
      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2();
      let pointerDownPos = { x: 0, y: 0 };

      const onPointerMove = (e: PointerEvent) => {
        if (!hoverFrameRef.current || !boardMeshRef.current) return;
        const rect = renderer.domElement.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(mouse, camera);
        const hits = raycaster.intersectObject(boardMeshRef.current);
        if (hits.length > 0) {
          const tileId = getTileFromWorldPoint(hits[0].point);
          if (tileId >= 0) {
            const pos = getTileWorldPosition(tileId);
            const dim = getTileDimensions(tileId);
            hoverFrameRef.current.position.set(pos.x, 0.29, pos.z);
            hoverFrameRef.current.scale.set(dim.w * 0.96, 1, dim.d * 0.96);
            hoverFrameRef.current.visible = true;
            renderer.domElement.style.cursor = 'pointer';
            return;
          }
        }
        hoverFrameRef.current.visible = false;
        renderer.domElement.style.cursor = 'grab';
      };

      const onPointerDown = (e: PointerEvent) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
      };

      const onPointerUp = (e: PointerEvent) => {
        const dx = e.clientX - pointerDownPos.x;
        const dy = e.clientY - pointerDownPos.y;
        const threshold = e.pointerType === 'touch' ? 14 : 7;
        if (Math.hypot(dx, dy) > threshold) return;

        const rect = renderer.domElement.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(mouse, camera);

        if (boardMeshRef.current) {
          const hits = raycaster.intersectObject(boardMeshRef.current);
          if (hits.length > 0) {
            const tileId = getTileFromWorldPoint(hits[0].point);
            if (tileId >= 0) {
              onTileClickRef.current(tileId);
            }
          }
        }
      };

      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      const onResize = () => {
        if (!container || !rendererRef.current || !cameraRef.current) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const aspect = w / Math.max(1, h);
        cameraRef.current.aspect = aspect;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(w, h);
        if (
          !userOrbitedRef.current &&
          controlsRef.current &&
          (cameraPresetRef.current === 'classic' || cameraPresetRef.current === 'top')
        ) {
          const pose = getResponsiveCameraPose(cameraPresetRef.current, w, h);
          cameraRef.current.position.copy(pose.pos);
          controlsRef.current.target.copy(pose.target);
          controlsRef.current.update();
        }
      };
      window.addEventListener('resize', onResize);

      let resizeObserver: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(onResize);
        resizeObserver.observe(container);
      }

      // Animation Loop with Delta Time
      let animId: number;
      let prevTime = performance.now();

      const animate = (now: number) => {
        animId = requestAnimationFrame(animate);
        const dt = Math.min(0.05, (now - prevTime) / 1000);
        prevTime = now;
        const elapsed = now * 0.001;

        const latest = stateRef.current;

        // 1. Match Start Drive-In Intro Animation (cars roll around GO corner & park on starting grid)
        if (introDriveRef.current?.active) {
          const intro = introDriveRef.current;
          const t = (now - intro.startTime) / intro.duration;
          if (t < 1 && !isMovingAnimRef.current) {
            const u = 1 - Math.pow(1 - t, 3);
            if (t > 0.78 && !intro.playedBrake) {
              intro.playedBrake = true;
              soundEngine.playCarBrake();
            }
            const players = latest.players;
            players.forEach((p, idx) => {
              if (p.bankrupt) return;
              const mesh = pawnMeshesRef.current[p.id];
              if (!mesh) return;
              const pos = getTileWorldPosition(p.position);
              const angle = (idx / Math.max(1, players.length)) * Math.PI * 2;
              const radius = getTokenOffsetRadius(p.position);
              const targetX = pos.x + Math.cos(angle) * radius;
              const targetZ = pos.z + Math.sin(angle) * radius;
              const startZ = targetZ - 2.6;
              mesh.position.set(targetX, 0.28, THREE.MathUtils.lerp(startZ, targetZ, u));
              // Turn smoothly from +Z approach (-PI/2) around corner into -X bottom road (-PI -> +PI)
              const targetRot = getTileTravelRotation(p.position);
              const startRot = -Math.PI / 2;
              const rotDelta = ((targetRot - startRot + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
              mesh.rotation.y = startRot + rotDelta * Math.pow(u, 1.4);

              const cd = (mesh.userData || {}) as {
                carBody?: THREE.Group;
                wheels?: THREE.Group[];
                headlightMat?: THREE.MeshStandardMaterial;
                taillightMat?: THREE.MeshStandardMaterial;
              };
              if (cd.wheels) {
                const spin = (1 - u) * dt * 22;
                cd.wheels.forEach((w) => {
                  w.rotation.z -= spin;
                });
              }
              if (cd.carBody) {
                if (t > 0.78) {
                  const bT = (t - 0.78) / 0.22;
                  cd.carBody.rotation.z = -0.08 * Math.sin(bT * Math.PI * 1.3) * (1 - bT);
                  if (cd.taillightMat) cd.taillightMat.emissiveIntensity = 2.4;
                } else {
                  cd.carBody.rotation.z = -0.02;
                  if (cd.headlightMat) cd.headlightMat.emissiveIntensity = 1.75;
                }
              }
            });
          } else {
            introDriveRef.current = null;
          }
        }

        // 1b. Victory Celebration Car Spin & Wheel Rev
        if (victorySpinRef.current) {
          const vs = victorySpinRef.current;
          const vElapsed = now - vs.startTime;
          const winMesh = pawnMeshesRef.current[vs.playerId];
          const winPlayer = latest.players.find((p) => p.id === vs.playerId);
          if (winMesh && vElapsed < vs.duration) {
            winMesh.rotation.y += dt * 7.5;
            winMesh.position.y = 0.28 + Math.abs(Math.sin(elapsed * 9)) * 0.24;
            const cd = (winMesh.userData || {}) as {
              carBody?: THREE.Group;
              wheels?: THREE.Group[];
              headlightMat?: THREE.MeshStandardMaterial;
            };
            if (cd.carBody) cd.carBody.rotation.x = 0.08;
            if (cd.headlightMat) cd.headlightMat.emissiveIntensity = 2.2;
            if (cd.wheels) {
              cd.wheels.forEach((w) => {
                w.rotation.z -= dt * 24;
              });
            }
            if (now - vs.lastSpark > 180) {
              vs.lastSpark = now;
              spawnExhaustPuff(
                winMesh.position.x,
                winMesh.position.z,
                winMesh.rotation.y,
                winPlayer?.color || '#facc15',
                2
              );
            }
          } else {
            if (winMesh && winPlayer) {
              winMesh.position.y = 0.28;
              winMesh.rotation.y = getTileTravelRotation(winPlayer.position);
              const cd = (winMesh.userData || {}) as {
                carBody?: THREE.Group;
                headlightMat?: THREE.MeshStandardMaterial;
              };
              if (cd.carBody) cd.carBody.rotation.set(0, 0, 0);
              if (cd.headlightMat) cd.headlightMat.emissiveIntensity = 0.9;
            }
            victorySpinRef.current = null;
          }
        }

        // 1c. Active Player Halo & Subtle Engine Idle Hum (car stays aligned along its track lane)
        if (latest.started && activeHaloRef.current) {
          const curPlayer = latest.players[latest.turnIndex];
          const focusMesh = curPlayer ? pawnMeshesRef.current[curPlayer.id] : null;
          if (focusMesh && !curPlayer.bankrupt) {
            activeHaloRef.current.visible = true;
            activeHaloRef.current.position.set(
              focusMesh.position.x,
              0.30,
              focusMesh.position.z
            );
            const pulse = 1 + Math.sin(elapsed * 5.0) * 0.14;
            activeHaloRef.current.scale.set(pulse, pulse, 1);

            if (
              !isMovingAnimRef.current &&
              !introDriveRef.current?.active &&
              victorySpinRef.current?.playerId !== curPlayer.id
            ) {
              focusMesh.position.y = 0.28;
              focusMesh.rotation.y = getTileTravelRotation(curPlayer.position);
              const cd = (focusMesh.userData || {}) as {
                carBody?: THREE.Group;
                headlightMat?: THREE.MeshStandardMaterial;
              };
              if (cd.carBody) {
                cd.carBody.position.y = Math.sin(elapsed * 22) * 0.005;
                cd.carBody.rotation.set(0, 0, 0);
              }
              if (cd.headlightMat) {
                cd.headlightMat.emissiveIntensity = 0.85 + Math.sin(elapsed * 4.5) * 0.3;
              }
            }
          } else {
            activeHaloRef.current.visible = false;
          }
        }

        // 2. Free Parking Pot Coin Stack Visibility & Subtle Gleam
        if (potGroupRef.current) {
          potGroupRef.current.visible = latest.rules.freeParking && latest.freeParkingPot > 0;
          if (potGroupRef.current.visible) {
            potGroupRef.current.rotation.y += dt * 1.2;
          }
        }

        // 3. Smooth Camera Preset Lerp (stops cleanly when close or on user drag)
        if (cameraLerpRef.current.active && controlsRef.current) {
          camera.position.lerp(cameraLerpRef.current.pos, 0.10);
          controlsRef.current.target.lerp(cameraLerpRef.current.target, 0.10);
          if (camera.position.distanceTo(cameraLerpRef.current.pos) < 0.08) {
            cameraLerpRef.current.active = false;
          }
        } else if (cameraPresetRef.current === 'follow' && controlsRef.current) {
          const curPlayer = latest.players[latest.turnIndex];
          const focusMesh = curPlayer ? pawnMeshesRef.current[curPlayer.id] : null;
          if (focusMesh) {
            controlsRef.current.target.lerp(focusMesh.position, 0.08);
          }
        }

        // 4. Update 3D Particle Bursts
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
          const p = particlesRef.current[i];
          p.life += dt;
          if (p.life >= p.maxLife) {
            scene.remove(p.mesh);
            p.mesh.geometry.dispose();
            (p.mesh.material as THREE.Material).dispose();
            particlesRef.current.splice(i, 1);
            continue;
          }
          p.vel.y -= p.gravity * dt;
          p.mesh.position.addScaledVector(p.vel, dt);
          if (p.gravity > 0 && p.mesh.position.y < 0.32) {
            p.mesh.position.y = 0.32;
            p.vel.y *= -0.45;
          }
          p.mesh.rotation.x += p.rotVel.x * dt;
          p.mesh.rotation.y += p.rotVel.y * dt;
          p.mesh.rotation.z += p.rotVel.z * dt;
          const fade = 1 - p.life / p.maxLife;
          (p.mesh.material as THREE.MeshStandardMaterial).opacity = fade;
        }

        // 5. Update Expanding Ring Waves
        for (let i = ringWavesRef.current.length - 1; i >= 0; i--) {
          const rw = ringWavesRef.current[i];
          rw.life += dt;
          if (rw.life >= rw.maxLife) {
            scene.remove(rw.mesh);
            rw.mesh.geometry.dispose();
            (rw.mesh.material as THREE.Material).dispose();
            ringWavesRef.current.splice(i, 1);
            continue;
          }
          const t = rw.life / rw.maxLife;
          const sc = 1 + t * rw.maxScale;
          rw.mesh.scale.set(sc, sc, 1);
          (rw.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t);
        }

        controls.update();
        renderer.render(scene, camera);
      };
      animId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(animId);
        window.removeEventListener('resize', onResize);
        resizeObserver?.disconnect();
        if (renderer.domElement) {
          renderer.domElement.removeEventListener('pointermove', onPointerMove);
          renderer.domElement.removeEventListener('pointerdown', onPointerDown);
          renderer.domElement.removeEventListener('pointerup', onPointerUp);
          container.removeChild(renderer.domElement);
        }
        renderer.dispose();
      };
    }, []);

    const ownershipKey = useMemo(
      () =>
        Object.entries(state.propertyOwners)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([tid, oid]) => {
            const owner = state.players.find((p) => p.id === oid);
            return `${tid}:${oid}:${owner?.color || ''}:${owner?.token || ''}:${
              state.mortgaged[Number(tid)] ? 1 : 0
            }`;
          })
          .join('|'),
      [state.propertyOwners, state.players, state.mortgaged]
    );

    // Dynamically re-render board canvas whenever language, ownership, or mortgage status changes
    useEffect(() => {
      if (boardMeshRef.current) {
        const materials = boardMeshRef.current.material as THREE.Material[];
        const topMat = materials?.[2] as THREE.MeshStandardMaterial | undefined;
        if (topMat) {
          topMat.map?.dispose();
          topMat.map = createProceduralBoardTexture(
            lang,
            state.propertyOwners,
            state.players,
            state.mortgaged
          );
          topMat.needsUpdate = true;
        }
      }
      if (deckMaterialsRef.current.chance) {
        deckMaterialsRef.current.chance.map?.dispose();
        deckMaterialsRef.current.chance.map = createCardTopTexture('CHANCE', lang);
        deckMaterialsRef.current.chance.needsUpdate = true;
      }
      if (deckMaterialsRef.current.chest) {
        deckMaterialsRef.current.chest.map?.dispose();
        deckMaterialsRef.current.chest.map = createCardTopTexture('CHEST', lang);
        deckMaterialsRef.current.chest.needsUpdate = true;
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lang, ownershipKey]);

    // Sync Pawns with Player State (skip repositioning during active hop animation)
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene || isMovingAnimRef.current) return;

      Object.values(pawnMeshesRef.current).forEach((m) => scene.remove(m));
      pawnMeshesRef.current = {};

      state.players.forEach((p, idx) => {
        if (p.bankrupt) return;
        const mesh = buildTokenMesh(p.token, p.color);
        const pos = getTileWorldPosition(p.position);
        const angle = (idx / Math.max(1, state.players.length)) * Math.PI * 2;
        const radius = getTokenOffsetRadius(p.position);
        mesh.position.set(
          pos.x + Math.cos(angle) * radius,
          0.28,
          pos.z + Math.sin(angle) * radius
        );
        mesh.rotation.y = getTileTravelRotation(p.position);
        scene.add(mesh);
        pawnMeshesRef.current[p.id] = mesh;
      });

      if (state.started && !prevStartedRef.current) {
        prevStartedRef.current = true;
        introDriveRef.current = {
          active: true,
          startTime: performance.now(),
          duration: 780,
        };
        soundEngine.playCarStart();
        const goPos = getTileWorldPosition(0);
        spawnCarRing(goPos.x, goPos.z, '#facc15', 3.4);
      } else if (!state.started) {
        prevStartedRef.current = false;
        introDriveRef.current = null;
        victorySpinRef.current = null;
      }
    }, [state.players, state.started]);

    // Sync Houses, Hotels & Color-Matched Property Ownership Frames (with pop-in animation)
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      buildingObjsRef.current.forEach((m) => scene.remove(m));
      buildingObjsRef.current = [];

      Object.entries(state.propertyOwners).forEach(([tidStr, ownerId]) => {
        const tid = Number(tidStr);
        const owner = state.players.find((p) => p.id === ownerId);
        if (!owner) return;

        const basePos = getTileWorldPosition(tid);
        const dir = new THREE.Vector3(0, 0, 0);
        let tileRotY = 0;
        if (tid > 0 && tid < 10) {
          dir.set(0, 0, -1);
          tileRotY = 0;
        } else if (tid > 10 && tid < 20) {
          dir.set(1, 0, 0);
          tileRotY = -Math.PI / 2;
        } else if (tid > 20 && tid < 30) {
          dir.set(0, 0, 1);
          tileRotY = Math.PI;
        } else if (tid > 30 && tid < 40) {
          dir.set(-1, 0, 0);
          tileRotY = Math.PI / 2;
        }

        // Houses (1..4) or Hotel (5) neatly seated inside the tile's rounded top cap with owner-color plinth
        const hCount = state.houses[tid] || 0;
        const prevCount = prevHousesRef.current[tid] || 0;
        const newlyBuilt = hCount > prevCount;

        if (hCount === 5) {
          const hotel = buildHotelMesh(owner.color);
          hotel.position.set(basePos.x + dir.x * 1.21, 0.275, basePos.z + dir.z * 1.21);
          hotel.rotation.y = tileRotY;

          if (newlyBuilt) {
            hotel.scale.set(0.1, 0.1, 0.1);
            const t0 = performance.now();
            const bounce = (now: number) => {
              const p = Math.min(1, (now - t0) / 380);
              const s = p < 0.7 ? THREE.MathUtils.lerp(0.1, 1.2, p / 0.7) : THREE.MathUtils.lerp(1.2, 1.0, (p - 0.7) / 0.3);
              hotel.scale.set(s, s, s);
              if (p < 1) requestAnimationFrame(bounce);
            };
            requestAnimationFrame(bounce);
          }
          scene.add(hotel);
          buildingObjsRef.current.push(hotel);
        } else if (hCount > 0) {
          for (let i = 0; i < hCount; i++) {
            const house = buildHouseMesh(owner.color);
            const spread = (i - (hCount - 1) / 2) * 0.44;
            const px =
              tid < 10 || (tid > 20 && tid < 30)
                ? basePos.x + spread
                : basePos.x + dir.x * 1.21;
            const pz =
              tid < 10 || (tid > 20 && tid < 30)
                ? basePos.z + dir.z * 1.21
                : basePos.z + spread;
            house.position.set(px, 0.275, pz);
            house.rotation.y = tileRotY;

            if (newlyBuilt && i === hCount - 1) {
              house.scale.set(0.1, 0.1, 0.1);
              const t0 = performance.now();
              const bounce = (now: number) => {
                const p = Math.min(1, (now - t0) / 340);
                const s = p < 0.7 ? THREE.MathUtils.lerp(0.1, 1.25, p / 0.7) : THREE.MathUtils.lerp(1.25, 1.0, (p - 0.7) / 0.3);
                house.scale.set(s, s, s);
                if (p < 1) requestAnimationFrame(bounce);
              };
              requestAnimationFrame(bounce);
            }
            scene.add(house);
            buildingObjsRef.current.push(house);
          }
        }
      });

      prevHousesRef.current = { ...state.houses };
    }, [state.propertyOwners, state.houses, state.mortgaged, state.players]);

    return (
      <div
        ref={containerRef}
        className="fixed inset-0 z-0 h-[100dvh] w-screen overflow-hidden cursor-grab active:cursor-grabbing touch-none"
      />
    );
  }
);

BoardCanvas3D.displayName = 'BoardCanvas3D';
export default BoardCanvas3D;
