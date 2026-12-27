import type { ComponentRef, RefObject } from 'react';
import { Platform, Share, View } from 'react-native';

export interface StudyReceiptSharePayload {
  username: string;
  major: string;
  rankTitle: string;
  level: number;
  points: number;
  completedFocusMinutes: number;
  completedSessions: number;
  goal: string;
  specialistBadges: string[];
  dateStamp: string;
  joinedRoomsCount?: number;
  questionsCount?: number;
  roomTitle?: string;
}

export interface StudyReceiptShareResult {
  ok: boolean;
  message: string;
}

export function buildStudyReceiptShareText(
  payload: StudyReceiptSharePayload
): string {
  const badgesText =
    payload.specialistBadges.length > 0
      ? payload.specialistBadges.join(', ')
      : 'None yet';

  const lines = [
    '☕ STUDYBLE — STUDY RECEIPT',
    `Date: ${payload.dateStamp}`,
    '------------------------------',
    `Username: ${payload.username || 'Student Member'}`,
    `Major: ${payload.major || 'General'}`,
    `Role & Level: ${payload.rankTitle} (Level ${payload.level})`,
    ...(payload.roomTitle ? [`Room: ${payload.roomTitle}`] : []),
    `Completed Focus: ${payload.completedFocusMinutes} min (${payload.completedSessions} ${
      payload.completedSessions === 1 ? 'session' : 'sessions'
    })`,
    ...(typeof payload.joinedRoomsCount === 'number' &&
    typeof payload.questionsCount === 'number'
      ? [
          `Joined Rooms: ${payload.joinedRoomsCount} · Q&A: ${payload.questionsCount}`,
        ]
      : []),
    `Current Goal: ${payload.goal || 'Stay focused'}`,
    `Pro At Badges: ${badgesText}`,
    '------------------------------',
    `TOTAL POINTS: ${payload.points} pts`,
    'Keep showing up calmly, one focus block at a time.',
  ];
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Web Canvas Receipt Renderer & Share/Download
// ---------------------------------------------------------------------------

interface WebCanvas2DContext {
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  font: string;
  textAlign: 'left' | 'right' | 'center' | 'start' | 'end';
  textBaseline: 'top' | 'middle' | 'alphabetic' | 'bottom';
  save: () => void;
  restore: () => void;
  scale: (x: number, y: number) => void;
  translate: (x: number, y: number) => void;
  rotate: (angle: number) => void;
  beginPath: () => void;
  closePath: () => void;
  moveTo: (x: number, y: number) => void;
  lineTo: (x: number, y: number) => void;
  quadraticCurveTo: (cpx: number, cpy: number, x: number, y: number) => void;
  fill: () => void;
  stroke: () => void;
  fillRect: (x: number, y: number, w: number, h: number) => void;
  setLineDash: (segments: number[]) => void;
  fillText: (text: string, x: number, y: number, maxWidth?: number) => void;
  measureText: (text: string) => { width: number };
}

interface WebCanvasElement {
  width: number;
  height: number;
  getContext: (type: '2d') => WebCanvas2DContext | null;
  toBlob: (
    callback: (blob: Blob | null) => void,
    type?: string,
    quality?: number
  ) => void;
  toDataURL: (type?: string, quality?: number) => string;
}

function drawRoundedRect(
  ctx: WebCanvas2DContext,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: WebCanvas2DContext,
  text: string,
  maxWidth: number
): string[] {
  const clean = (text || '').trim();
  if (!clean) return ['—'];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : ['—'];
}

function renderWebReceiptCanvas(
  payload: StudyReceiptSharePayload
): WebCanvasElement {
  const doc = (globalThis as unknown as { document?: any }).document;
  if (!doc || typeof doc.createElement !== 'function') {
    throw new Error('Browser canvas is unavailable');
  }

  const dpr = 2;
  const width = 460;
  const outerPad = 20;
  const cardPad = 26;
  const cardX = outerPad;
  const cardW = width - outerPad * 2;
  const innerX = cardX + cardPad;
  const innerW = cardW - cardPad * 2;

  // Measure dynamic blocks first so canvas height fits cleanly
  const measureCanvas: WebCanvasElement = doc.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) {
    throw new Error('2D canvas context unavailable');
  }

  mctx.font = '500 14px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
  const goalLines = wrapCanvasText(
    mctx,
    payload.goal || 'Stay focused and keep showing up.',
    innerW - 24
  );

  const infoRows: Array<{ label: string; value: string }> = [
    { label: 'USERNAME', value: payload.username || 'Student Member' },
    { label: 'MAJOR', value: payload.major || 'General' },
    {
      label: 'ROLE & LEVEL',
      value: `${payload.rankTitle} · Lv.${payload.level}`,
    },
  ];
  if (payload.roomTitle) {
    infoRows.push({ label: 'ACTIVE ROOM', value: payload.roomTitle });
  }

  const statRows: Array<{ label: string; value: string }> = [
    {
      label: 'FOCUS MINUTES',
      value: `${payload.completedFocusMinutes} min (${payload.completedSessions} ${
        payload.completedSessions === 1 ? 'session' : 'sessions'
      })`,
    },
  ];
  if (typeof payload.joinedRoomsCount === 'number') {
    statRows.push({
      label: 'JOINED ROOMS',
      value: String(payload.joinedRoomsCount),
    });
  }
  if (typeof payload.questionsCount === 'number') {
    statRows.push({
      label: 'Q&A THREADS',
      value: String(payload.questionsCount),
    });
  }

  const badgesHeight =
    payload.specialistBadges.length > 0
      ? Math.ceil(payload.specialistBadges.length / 2) * 32 + 8
      : 24;
  const goalBoxHeight = goalLines.length * 20 + 20;

  const contentHeight =
    26 + // top card pad
    76 + // header
    24 + // divider 1
    infoRows.length * 28 +
    24 + // divider 2
    statRows.length * 28 +
    22 +
    goalBoxHeight +
    24 +
    badgesHeight +
    24 + // solid divider
    38 + // total points
    52 + // stamp
    32 + // quote
    22; // bottom card pad

  const totalHeight = outerPad * 2 + contentHeight;

  const canvas: WebCanvasElement = doc.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = totalHeight * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable');
  }
  ctx.scale(dpr, dpr);

  // Outer Warm Cream Canvas
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, width, totalHeight);

  // Receipt Paper Card
  drawRoundedRect(ctx, cardX, outerPad, cardW, contentHeight, 22);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#EBCFD7';
  ctx.stroke();

  let y = outerPad + 28;

  // Header
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#5A1120';
  ctx.font = '700 11px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('☕ STUDYBLE CO-WORKING', width / 2, y);
  y += 20;

  ctx.fillStyle = '#5A1120';
  ctx.font = '800 22px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('STUDY RECEIPT', width / 2, y);
  y += 30;

  ctx.fillStyle = '#7A5B63';
  ctx.font = '600 12px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(payload.dateStamp, width / 2, y);
  y += 26;

  // Dashed divider helper
  const drawDashedDivider = () => {
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = '#E5C6CF';
    ctx.lineWidth = 1.25;
    ctx.moveTo(innerX, y);
    ctx.lineTo(innerX + innerW, y);
    ctx.stroke();
    ctx.restore();
    y += 18;
  };

  drawDashedDivider();

  const drawKvRow = (label: string, value: string) => {
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7A5B63';
    ctx.font = '700 11px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(label, innerX, y + 2);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#5A1120';
    ctx.font = '700 13px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(value, innerX + innerW, y, innerW * 0.62);
    y += 28;
  };

  for (const row of infoRows) {
    drawKvRow(row.label, row.value);
  }

  y += 4;
  drawDashedDivider();

  for (const row of statRows) {
    drawKvRow(row.label, row.value);
  }

  // Goal Block
  y += 4;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7A5B63';
  ctx.font = '700 11px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('CURRENT STUDY GOAL', innerX, y);
  y += 18;

  drawRoundedRect(ctx, innerX, y, innerW, goalBoxHeight, 10);
  ctx.fillStyle = '#FFFDF7';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#EBCFD7';
  ctx.stroke();

  ctx.fillStyle = '#2B161C';
  ctx.font = '500 13.5px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
  let gy = y + 10;
  for (const line of goalLines) {
    ctx.fillText(line, innerX + 12, gy);
    gy += 20;
  }
  y += goalBoxHeight + 16;

  // Badges Block
  ctx.fillStyle = '#7A5B63';
  ctx.font = '700 11px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('EARNED “PRO AT” BADGES', innerX, y);
  y += 18;

  if (payload.specialistBadges.length > 0) {
    let bx = innerX;
    let by = y;
    ctx.font = '700 11.5px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
    for (const badge of payload.specialistBadges) {
      const label = `✦ ${badge}`;
      const pillW = Math.min(innerW, ctx.measureText(label).width + 22);
      if (bx + pillW > innerX + innerW && bx > innerX) {
        bx = innerX;
        by += 32;
      }
      drawRoundedRect(ctx, bx, by, pillW, 24, 12);
      ctx.fillStyle = '#F6C9D3';
      ctx.fill();
      ctx.fillStyle = '#5A1120';
      ctx.textAlign = 'left';
      ctx.fillText(label, bx + 11, by + 5);
      bx += pillW + 8;
    }
    y = by + 34;
  } else {
    ctx.fillStyle = '#8F737A';
    ctx.font = 'italic 12px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('None unlocked yet (score 4/5 in Pro At Certification)', innerX, y);
    y += 26;
  }

  // Solid Rich Maroon Divider
  ctx.beginPath();
  ctx.strokeStyle = '#5A1120';
  ctx.lineWidth = 2;
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();
  y += 16;

  // Total Points
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5A1120';
  ctx.font = '800 14px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('TOTAL POINTS', innerX, y + 4);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#5A1120';
  ctx.font = '800 22px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`${payload.points} PTS`, innerX + innerW, y);
  y += 42;

  // Rotated Stamp Box
  ctx.save();
  ctx.translate(width / 2, y + 14);
  ctx.rotate((-2 * Math.PI) / 180);
  drawRoundedRect(ctx, -74, -14, 148, 28, 8);
  ctx.fillStyle = '#FDEFF3';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#5A1120';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5A1120';
  ctx.font = '800 12px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('WELL DONE ✦', 0, 1);
  ctx.restore();
  y += 46;

  // Footer Quote
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#7A5B63';
  ctx.font = 'italic 12px "Poppins", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('“Small, steady study blocks build lasting mastery.”', width / 2, y);

  return canvas;
}

function triggerWebBlobDownload(blob: Blob, filename: string) {
  const win = globalThis as unknown as {
    document?: any;
    URL?: { createObjectURL: (b: Blob) => string; revokeObjectURL: (u: string) => void };
  };
  if (!win.document || !win.URL) {
    throw new Error('Browser download API unavailable');
  }
  const objectUrl = win.URL.createObjectURL(blob);
  const link = win.document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.style.display = 'none';
  win.document.body?.appendChild(link);
  link.click();
  win.document.body?.removeChild(link);
  setTimeout(() => {
    win.URL?.revokeObjectURL(objectUrl);
  }, 1500);
}

async function shareStudyReceiptOnWeb(
  payload: StudyReceiptSharePayload
): Promise<StudyReceiptShareResult> {
  const canvas = renderWebReceiptCanvas(payload);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/png', 1);
  });

  if (!blob) {
    throw new Error('Could not encode receipt PNG');
  }

  const filename = 'studyble-receipt.png';
  const nav = (globalThis as unknown as { navigator?: any }).navigator;
  const FileCtor = (globalThis as unknown as { File?: any }).File;

  // Use native Web Share Level 2 file sharing when supported (iOS/macOS Safari, Android Chrome)
  if (
    nav &&
    typeof nav.share === 'function' &&
    typeof nav.canShare === 'function' &&
    typeof FileCtor === 'function'
  ) {
    const file = new FileCtor([blob], filename, { type: 'image/png' });
    let canShareFiles = false;
    try {
      canShareFiles = Boolean(nav.canShare({ files: [file] }));
    } catch {
      canShareFiles = false;
    }

    if (canShareFiles) {
      try {
        await nav.share({
          title: 'Studyble Study Receipt',
          text: buildStudyReceiptShareText(payload),
          files: [file],
        });
        return {
          ok: true,
          message: 'Study Receipt image shared!',
        };
      } catch (err: any) {
        if (err && (err.name === 'AbortError' || err.code === 20)) {
          return {
            ok: true,
            message: 'Share sheet closed.',
          };
        }
        // Fall through to direct PNG download if Web Share is blocked by browser context
      }
    }
  }

  triggerWebBlobDownload(blob, filename);
  return {
    ok: true,
    message: 'Study Receipt saved as studyble-receipt.png!',
  };
}

// ---------------------------------------------------------------------------
// Native (iOS / Android) View-Shot Capture & Expo Sharing
// ---------------------------------------------------------------------------

async function shareStudyReceiptOnNative(
  receiptCardRef: RefObject<ComponentRef<typeof View> | null>,
  payload: StudyReceiptSharePayload
): Promise<StudyReceiptShareResult> {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');
  const sharingAvailable = await Sharing.isAvailableAsync();

  if (!sharingAvailable) {
    const result = await Share.share({
      title: 'Studyble Study Receipt',
      message: buildStudyReceiptShareText(payload),
    });
    return {
      ok: true,
      message:
        result.action === Share.sharedAction
          ? 'Image sharing unavailable on this device — shared as text.'
          : 'Share sheet closed.',
    };
  }

  if (!receiptCardRef.current) {
    return {
      ok: false,
      message: 'Receipt card is not ready to capture yet. Please try again.',
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const viewShot = require('react-native-view-shot') as typeof import('react-native-view-shot');
  const uri = await viewShot.captureRef(receiptCardRef, {
    format: 'png',
    quality: 1,
    result: 'tmpfile',
  });

  await Sharing.shareAsync(uri, {
    mimeType: 'image/png',
    UTI: 'public.png',
    dialogTitle: 'Share Study Receipt',
  });

  return {
    ok: true,
    message: 'Study Receipt image ready to share!',
  };
}

/**
 * Cross-platform Study Receipt PNG capture & share:
 * - Web: renders crisp HTML <canvas> PNG and shares via Web Share API or downloads `studyble-receipt.png`.
 * - iOS/Android: captures the mounted card via `react-native-view-shot` and shares via `expo-sharing`.
 */
export async function shareStudyReceiptImage(
  receiptCardRef: RefObject<ComponentRef<typeof View> | null>,
  payload: StudyReceiptSharePayload
): Promise<StudyReceiptShareResult> {
  if (Platform.OS === 'web') {
    return shareStudyReceiptOnWeb(payload);
  }
  return shareStudyReceiptOnNative(receiptCardRef, payload);
}
