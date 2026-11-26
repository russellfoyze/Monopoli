'use client';

import React, { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  BOARD_TILES,
  BOARD_SIZE,
  CORNER_SIZE,
  TILE_WIDTH,
  GameState,
  PlayerTokenType,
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
  setCameraPreset: (preset: CameraPresetType) => void;
  triggerTileEffect: (tileId: number, effect: BoardEffectType) => void;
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

function createProceduralBoardTexture(lang: Language = 'bn'): THREE.CanvasTexture {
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

    ctx.fillStyle = '#9be89b';
    ctx.fillRect(-w / 2, -h / 2, w, h);

    // Subtle top/left highlight inside tile
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);

    ctx.strokeStyle = '#0f2916';
    ctx.lineWidth = 4;
    ctx.strokeRect(-w / 2, -h / 2, w, h);

    const displayName = lang === 'en' && tile.shortEn ? tile.shortEn : tile.short;
    const fontFam =
      lang === 'en'
        ? 'sans-serif'
        : '"Hind Siliguri", "Noto Sans Bengali", sans-serif';
    const maxTextW = w - 16;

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
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.22, metalness: 0.58 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.18, metalness: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.1, metalness: 0.85 });

  // Stepped pedestal base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.16, 20), mat);
  base.position.y = 0.08;
  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 24), goldMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 0.16;
  group.add(base, trimRing);

  if (tokenType === 'tophat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.07, 20), mat);
    brim.position.y = 0.22;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.64, 20), mat);
    crown.position.y = 0.56;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.12, 20), goldMat);
    ribbon.position.y = 0.34;
    const topCap = new THREE.Mesh(new THREE.CircleGeometry(0.31, 20), goldMat);
    topCap.rotation.x = -Math.PI / 2;
    topCap.position.y = 0.885;
    group.add(brim, crown, ribbon, topCap);
  } else if (tokenType === 'car') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.24, 0.46), mat);
    chassis.position.y = 0.32;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.40), mat);
    cabin.position.set(-0.04, 0.54, 0);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.15, 0.36), glassMat);
    windshield.position.set(-0.02, 0.53, 0);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.48), goldMat);
    bumper.position.y = 0.22;
    group.add(chassis, cabin, windshield, bumper);
    // 4 wheels
    [
      [-0.26, 0.20, 0.23],
      [0.26, 0.20, 0.23],
      [-0.26, 0.20, -0.23],
      [0.26, 0.20, -0.23],
    ].forEach(([wx, wy, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), darkMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, wy, wz);
      group.add(wheel);
    });
  } else if (tokenType === 'ship') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.22, 0.40), mat);
    hull.position.y = 0.28;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.26, 4), mat);
    bow.rotation.z = -Math.PI / 2;
    bow.rotation.x = Math.PI / 4;
    bow.position.set(0.56, 0.28, 0);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.20, 0.32), goldMat);
    deck.position.y = 0.49;
    const windows = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.34), glassMat);
    windows.position.y = 0.50;
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.28, 12), mat);
    funnel.position.set(-0.08, 0.72, 0);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.03), new THREE.MeshStandardMaterial({ color: '#dc2626' }));
    flag.position.set(-0.18, 0.84, 0);
    group.add(hull, bow, deck, windows, funnel, flag);
  } else if (tokenType === 'crown') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.34, 12), goldMat);
    band.position.y = 0.35;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), goldMat);
      point.position.set(Math.cos(a) * 0.32, 0.60, Math.sin(a) * 0.32);
      group.add(point);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.21), mat);
    gem.position.y = 0.64;
    group.add(band, gem);
  } else if (tokenType === 'boot') {
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.38), darkMat);
    sole.position.set(0.06, 0.23, 0);
    const vamp = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.34), mat);
    vamp.position.set(0.06, 0.36, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.48, 16), mat);
    leg.position.set(-0.14, 0.62, 0);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 8, 18), goldMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(-0.14, 0.84, 0);
    group.add(sole, vamp, leg, cuff);
  } else {
    // Thimble
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.37, 0.64, 18), mat);
    cone.position.y = 0.48;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), goldMat);
    cap.position.y = 0.80;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 18), goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.72;
    group.add(cone, cap, band);
  }

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}

function buildHouseMesh(): THREE.Group {
  const g = new THREE.Group();

  // Cream-gold plinth base so house pops off the emerald board
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.06, 0.40),
    new THREE.MeshStandardMaterial({ color: '#fef9c3', roughness: 0.4, metalness: 0.1 })
  );
  base.position.y = 0.03;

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

function buildHotelMesh(): THREE.Group {
  const g = new THREE.Group();

  // Golden stepped marble foundation
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(1.10, 0.08, 0.56),
    new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.3, metalness: 0.35 })
  );
  plinth.position.y = 0.04;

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

function buildOwnershipMarkerMesh(ownerColor: string, isMortgaged: boolean): THREE.Group {
  const g = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: isMortgaged ? '#94a3b8' : '#facc15',
    roughness: 0.24,
    metalness: 0.75,
  });

  const barMat = new THREE.MeshStandardMaterial({
    color: isMortgaged ? '#334155' : ownerColor,
    emissive: isMortgaged ? '#0f172a' : ownerColor,
    emissiveIntensity: isMortgaged ? 0.1 : 0.28,
    roughness: 0.25,
    metalness: 0.3,
  });

  // Full-width brass & player-color territory ribbon along the inner tile border
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.05, 0.20), goldMat);
  basePlate.position.y = 0.025;

  const colorBar = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, 0.14), barMat);
  colorBar.position.y = 0.075;

  // Raised gold end finials framing the property territory
  [-0.84, 0.84].forEach((ex) => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.14, 8), goldMat);
    cap.position.set(ex, 0.07, 0);
    g.add(cap);
  });

  // Central Royal Sompotti Crest Shield standing visibly above the ribbon
  const shieldBack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 6), goldMat);
  shieldBack.rotation.x = Math.PI / 2;
  shieldBack.position.set(0, 0.18, 0);

  const shieldGem = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.09, 6), barMat);
  shieldGem.rotation.x = Math.PI / 2;
  shieldGem.position.set(0, 0.18, 0);

  g.add(basePlate, colorBar, shieldBack, shieldGem);

  if (isMortgaged) {
    const lockMat = new THREE.MeshStandardMaterial({
      color: '#e11d48',
      emissive: '#9f1239',
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    const slash = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.11), lockMat);
    slash.position.set(0, 0.18, 0);
    slash.rotation.z = Math.PI / 6;
    g.add(slash);
  }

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
    const cameraPresetRef = useRef<CameraPresetType>(cameraPreset);
    const stateRef = useRef<GameState>(state);
    const onTileClickRef = useRef<(tileId: number) => void>(onTileClick);

    cameraPresetRef.current = cameraPreset;
    stateRef.current = state;
    onTileClickRef.current = onTileClick;

    const spawnTileBurst = (tileId: number, effect: BoardEffectType) => {
      const scene = sceneRef.current;
      if (!scene) return;
      const origin = getTileWorldPosition(tileId);

      // Expanding ring wave on the tile
      const ringColor =
        effect === 'jail'
          ? 0xef4444
          : effect === 'buy'
          ? 0x22c55e
          : effect === 'victory'
          ? 0xfacc15
          : 0xfde047;

      const waveGeo = new THREE.RingGeometry(0.35, 0.52, 28);
      const waveMat = new THREE.MeshBasicMaterial({
        color: ringColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      });
      const wave = new THREE.Mesh(waveGeo, waveMat);
      wave.rotation.x = -Math.PI / 2;
      wave.position.set(origin.x, 0.32, origin.z);
      scene.add(wave);
      ringWavesRef.current.push({
        mesh: wave,
        life: 0,
        maxLife: 0.65,
        maxScale: effect === 'jackpot' || effect === 'victory' ? 4.5 : 2.6,
      });

      // 3D particles (coins, confetti, sparkles)
      const count =
        effect === 'victory' ? 48 : effect === 'jackpot' ? 28 : effect === 'buy' ? 18 : 12;
      const palette =
        effect === 'jail'
          ? [0xef4444, 0xf97316, 0x3b82f6]
          : effect === 'buy'
          ? [0x22c55e, 0xfacc15, 0xffffff]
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
        isMovingAnimRef.current = true;
        const dir = totalSteps > 0 ? 1 : -1;
        let done = 0;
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
        let currentPos = startPos;
        let finished = false;
        let safetyTimer: ReturnType<typeof setTimeout> | null = null;

        const finishMove = () => {
          if (finished) return;
          finished = true;
          if (safetyTimer) clearTimeout(safetyTimer);
          for (let s = done + 1; s < absSteps; s++) {
            const interPos = (startPos + s * dir + 400) % 40;
            if (dir > 0 && interPos === 0) {
              spawnTileBurst(0, 'coins');
              if (onStepPassedGo) onStepPassedGo();
            }
          }
          const finalTilePos = (startPos + totalSteps + 400) % 40;
          const finalTarget = getTileWorldPosition(finalTilePos);
          const angle = (playerIdx / Math.max(1, latestPlayers.length)) * Math.PI * 2;
          const radius = getTokenOffsetRadius(finalTilePos);
          const mesh = pawnMeshesRef.current[playerId];
          if (mesh) {
            mesh.position.set(
              finalTarget.x + Math.cos(angle) * radius,
              0.28,
              finalTarget.z + Math.sin(angle) * radius
            );
            mesh.scale.set(1, 1, 1);
          }
          isMovingAnimRef.current = false;
          if (onComplete) onComplete();
        };

        if (typeof document !== 'undefined' && document.hidden) {
          safetyTimer = setTimeout(finishMove, 60);
          return;
        }

        safetyTimer = setTimeout(finishMove, absSteps * 280 + 600);

        const hopOnce = () => {
          if (finished) return;
          if (typeof document !== 'undefined' && document.hidden) {
            finishMove();
            return;
          }
          currentPos = (currentPos + dir + 40) % 40;
          done++;
          soundEngine.playHop();

          if (dir > 0 && currentPos === 0 && done < absSteps) {
            spawnTileBurst(0, 'coins');
            if (onStepPassedGo) onStepPassedGo();
          }

          const mesh = pawnMeshesRef.current[playerId];
          const target = getTileWorldPosition(currentPos);
          const angle = (playerIdx / Math.max(1, latestPlayers.length)) * Math.PI * 2;
          const radius = getTokenOffsetRadius(currentPos);
          const destX = target.x + Math.cos(angle) * radius;
          const destZ = target.z + Math.sin(angle) * radius;

          if (!mesh) {
            if (done < absSteps) {
              setTimeout(hopOnce, 120);
            } else {
              finishMove();
            }
            return;
          }

          const startX = mesh.position.x;
          const startZ = mesh.position.z;
          const hopStart = performance.now();
          const hopDur = 140;

          const stepAnim = (now: number) => {
            if (finished) return;
            if (typeof document !== 'undefined' && document.hidden) {
              finishMove();
              return;
            }
            const t = Math.min(1, (now - hopStart) / hopDur);
            mesh.position.x = THREE.MathUtils.lerp(startX, destX, t);
            mesh.position.z = THREE.MathUtils.lerp(startZ, destZ, t);
            mesh.position.y = 0.28 + Math.sin(t * Math.PI) * 0.85;
            // Subtle squash & stretch feel
            const stretch = 1 + Math.sin(t * Math.PI) * 0.14;
            mesh.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));

            if (t < 1) {
              requestAnimationFrame(stepAnim);
            } else {
              mesh.position.set(destX, 0.28, destZ);
              mesh.scale.set(1, 1, 1);
              if (done < absSteps) {
                hopOnce();
              } else {
                finishMove();
              }
            }
          };
          requestAnimationFrame(stepAnim);
        };

        hopOnce();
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

      triggerTileEffect(tileId: number, effect: BoardEffectType) {
        spawnTileBurst(tileId, effect);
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
      const boardTex = createProceduralBoardTexture(lang);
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
          const card = new THREE.Mesh(
            new THREE.BoxGeometry(3.4, 0.048, 2.0),
            isTop
              ? [sideCardMat, sideCardMat, topCardMat, sideCardMat, sideCardMat, sideCardMat]
              : sideCardMat
          );
          card.position.y = i * 0.048;
          card.rotation.y = (Math.random() - 0.5) * 0.04;
          card.castShadow = true;
          card.receiveShadow = true;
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

        // 1. Active Player Halo & Gentle Idle Breathing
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

            if (!isMovingAnimRef.current) {
              focusMesh.position.y = 0.28 + Math.max(0, Math.sin(elapsed * 3.5)) * 0.12;
              focusMesh.rotation.y = Math.sin(elapsed * 1.4) * 0.18;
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
          if (p.mesh.position.y < 0.32) {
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

    // Dynamically re-render board canvas and card deck textures when language changes
    useEffect(() => {
      if (boardMeshRef.current) {
        const materials = boardMeshRef.current.material as THREE.Material[];
        const topMat = materials?.[2] as THREE.MeshStandardMaterial | undefined;
        if (topMat) {
          topMat.map?.dispose();
          topMat.map = createProceduralBoardTexture(lang);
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
    }, [lang]);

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
        scene.add(mesh);
        pawnMeshesRef.current[p.id] = mesh;
      });
    }, [state.players, state.started]);

    // Sync Houses, Hotels & Ownership Markers (with pop-in animation for newly built structures)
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

        const isMortgaged = !!state.mortgaged[tid];

        // Ownership Territory Bar & Crest along the inner tile rim (cleanly clear of street text & houses)
        const marker = buildOwnershipMarkerMesh(owner.color, isMortgaged);
        marker.position.set(basePos.x + dir.x * 1.60, 0.275, basePos.z + dir.z * 1.60);
        marker.rotation.y = tileRotY;
        scene.add(marker);
        buildingObjsRef.current.push(marker);

        // Houses (1..4) or Hotel (5) neatly seated inside the tile's color strip
        const hCount = state.houses[tid] || 0;
        const prevCount = prevHousesRef.current[tid] || 0;
        const newlyBuilt = hCount > prevCount;

        if (hCount === 5) {
          const hotel = buildHotelMesh();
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
            const house = buildHouseMesh();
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
