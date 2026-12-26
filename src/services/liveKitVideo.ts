import { Platform } from 'react-native';
import { Camera } from 'expo-camera';
import {
  ConnectionState,
  LocalVideoTrack,
  Participant,
  RemoteParticipant,
  RemoteTrackPublication,
  Room,
  RoomEvent,
  Track,
  TrackPublication,
  VideoPresets,
} from 'livekit-client';
import { CameraPresenceMode } from '../types/studyble';

export interface LiveKitVideoTrackRef {
  participant: Participant;
  publication: TrackPublication;
  source: Track.Source;
}

export type LiveKitConnectionState =
  | 'unconfigured'
  | 'unsupported-runtime'
  | 'connecting'
  | 'connected'
  | 'error';

export type LiveRoomVideoTracksMap = Record<string, LiveKitVideoTrackRef>;

export interface LiveKitDiagnostics {
  connectionState: LiveKitConnectionState;
  roomName: string;
  remoteParticipantsCount: number;
  remoteVideoPubsCount: number;
  lastError: string;
}

export function formatLiveKitDiagnostics(diag: LiveKitDiagnostics): string {
  return `LK:${diag.connectionState} | room:${diag.roomName} | peers:${diag.remoteParticipantsCount} | pubs:${diag.remoteVideoPubsCount} | err:${diag.lastError || 'none'}`;
}

export interface LiveKitVideoSession {
  roomName: string;
  setCameraState: (
    cameraMode: CameraPresenceMode,
    deskFacing?: 'front' | 'back'
  ) => Promise<void>;
  recoverAfterForeground: (
    cameraMode: CameraPresenceMode,
    deskFacing?: 'front' | 'back'
  ) => Promise<void>;
  disconnect: () => Promise<void>;
}

const LIVEKIT_URL = (process.env.EXPO_PUBLIC_LIVEKIT_URL ?? '').trim();
const LIVEKIT_TOKEN_ENDPOINT = (
  process.env.EXPO_PUBLIC_LIVEKIT_TOKEN_ENDPOINT ?? ''
).trim();
const LIVEKIT_API_KEY = (process.env.EXPO_PUBLIC_LIVEKIT_API_KEY ?? '').trim();
const LIVEKIT_API_SECRET = (
  process.env.EXPO_PUBLIC_LIVEKIT_API_SECRET ?? ''
).trim();

function isRealValue(value: string): boolean {
  return (
    value.length > 0 &&
    !value.includes('YOUR_') &&
    !value.includes('example.com')
  );
}

export function isLiveKitConfigured(): boolean {
  const hasUrl =
    isRealValue(LIVEKIT_URL) &&
    (LIVEKIT_URL.startsWith('wss://') || LIVEKIT_URL.startsWith('ws://'));
  const hasEndpoint = isRealValue(LIVEKIT_TOKEN_ENDPOINT);
  const hasDevKeys =
    isRealValue(LIVEKIT_API_KEY) && isRealValue(LIVEKIT_API_SECRET);
  return hasUrl && (hasEndpoint || hasDevKeys);
}

export function isWebRTCRuntimeAvailable(): boolean {
  return (
    typeof globalThis !== 'undefined' &&
    typeof (globalThis as Record<string, unknown>).RTCPeerConnection ===
      'function'
  );
}

// Keep alias exported for callers
export const isNativeWebRTCAvailable = isWebRTCRuntimeAvailable;

// ---------------------------------------------------------------------------
// Pure-JS SHA-256 + HMAC-SHA256 + Base64URL for dev/preview JWT tokens
// (Zero extra dependencies; works identically in Hermes, iOS, Android, Web.)
// ---------------------------------------------------------------------------
const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function utf8ToBytes(str: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i += 1) {
    let c = str.charCodeAt(i);
    if (c < 0x80) {
      bytes.push(c);
    } else if (c < 0x800) {
      bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (next - 0xdc00);
        i += 1;
        bytes.push(
          0xf0 | (c >> 18),
          0x80 | ((c >> 12) & 0x3f),
          0x80 | ((c >> 6) & 0x3f),
          0x80 | (c & 0x3f)
        );
      }
    } else {
      bytes.push(
        0xe0 | (c >> 12),
        0x80 | ((c >> 6) & 0x3f),
        0x80 | (c & 0x3f)
      );
    }
  }
  return new Uint8Array(bytes);
}

function sha256(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(data);
  buf[data.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 =
        ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
        ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
        (w[i - 15] >>> 3);
      const s1 =
        ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
        ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
        (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 =
        ((e >>> 6) | (e << 26)) ^
        ((e >>> 11) | (e << 21)) ^
        ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 =
        ((a >>> 2) | (a << 30)) ^
        ((a >>> 13) | (a << 19)) ^
        ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

function hmacSha256(key: Uint8Array, message: Uint8Array): Uint8Array {
  const blockSize = 64;
  const k = new Uint8Array(blockSize);
  if (key.length > blockSize) {
    k.set(sha256(key));
  } else {
    k.set(key);
  }
  const oKeyPad = new Uint8Array(blockSize);
  const iKeyPad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i += 1) {
    oKeyPad[i] = k[i] ^ 0x5c;
    iKeyPad[i] = k[i] ^ 0x36;
  }
  const inner = new Uint8Array(blockSize + message.length);
  inner.set(iKeyPad);
  inner.set(message, blockSize);
  const innerHash = sha256(inner);

  const outer = new Uint8Array(blockSize + innerHash.length);
  outer.set(oKeyPad);
  outer.set(innerHash, blockSize);
  return sha256(outer);
}

const B64URL_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += B64URL_CHARS[(triple >> 18) & 0x3f];
    out += B64URL_CHARS[(triple >> 12) & 0x3f];
    if (i + 1 < bytes.length) out += B64URL_CHARS[(triple >> 6) & 0x3f];
    if (i + 2 < bytes.length) out += B64URL_CHARS[triple & 0x3f];
  }
  return out;
}

function mintDevLiveKitJwt(params: {
  apiKey: string;
  apiSecret: string;
  roomName: string;
  identity: string;
  name: string;
}): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = bytesToBase64Url(
    utf8ToBytes(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  );
  const payload = bytesToBase64Url(
    utf8ToBytes(
      JSON.stringify({
        iss: params.apiKey,
        sub: params.identity,
        name: params.name,
        nbf: nowSec - 10,
        exp: nowSec + 6 * 3600,
        video: {
          roomJoin: true,
          room: params.roomName,
          canPublish: true,
          canSubscribe: true,
          canPublishData: true,
        },
      })
    )
  );
  const signingInput = `${header}.${payload}`;
  const sig = bytesToBase64Url(
    hmacSha256(utf8ToBytes(params.apiSecret), utf8ToBytes(signingInput))
  );
  return `${signingInput}.${sig}`;
}

async function fetchLiveKitToken(params: {
  roomName: string;
  identity: string;
  name: string;
}): Promise<string> {
  if (isRealValue(LIVEKIT_TOKEN_ENDPOINT)) {
    const response = await fetch(LIVEKIT_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!response.ok) {
      throw new Error(`LiveKit token server responded with ${response.status}`);
    }
    const json = (await response.json()) as { token?: string };
    if (!json.token || typeof json.token !== 'string') {
      throw new Error('LiveKit token endpoint did not return a token.');
    }
    return json.token;
  }

  if (isRealValue(LIVEKIT_API_KEY) && isRealValue(LIVEKIT_API_SECRET)) {
    return mintDevLiveKitJwt({
      apiKey: LIVEKIT_API_KEY,
      apiSecret: LIVEKIT_API_SECRET,
      ...params,
    });
  }

  throw new Error(
    'LiveKit credentials are missing. Configure EXPO_PUBLIC_LIVEKIT_URL and token credentials in .env / EAS.'
  );
}

function collectActiveCameraTracks(room: Room): LiveRoomVideoTracksMap {
  const trackMap = new Map<string, LiveKitVideoTrackRef>();

  const attachCameraTrack = (participant: Participant) => {
    const id = participant.identity?.trim();
    if (!id) return;

    let pub: TrackPublication | undefined = participant.getTrackPublication(
      Track.Source.Camera
    );
    if (!pub || !pub.track || pub.isMuted) {
      // Fallback: inspect all videoTrackPublications (handles late-attached tracks)
      for (const candidate of participant.videoTrackPublications.values()) {
        if (candidate.track && !candidate.isMuted) {
          pub = candidate;
          break;
        }
      }
    }
    if (pub && pub.track && !pub.isMuted) {
      trackMap.set(id, {
        participant,
        publication: pub,
        source: pub.source || Track.Source.Camera,
      });
    }
  };

  attachCameraTrack(room.localParticipant);
  // Iterate over EVERY remote participant in the room (unlimited multi-peer)
  for (const remote of room.remoteParticipants.values()) {
    attachCameraTrack(remote);
  }

  // Always return a brand-new immutable object snapshot so React re-renders all tiles
  return Object.fromEntries(trackMap.entries());
}

function ensureSubscribedToRemoteParticipantVideos(
  remote: RemoteParticipant,
  roomName: string
): void {
  for (const pub of remote.videoTrackPublications.values()) {
    if (pub instanceof RemoteTrackPublication && !pub.isSubscribed) {
      console.log(
        `[LiveKit] Subscribing to remote video track room=${roomName} identity=${remote.identity} trackSid=${pub.trackSid}`
      );
      try {
        pub.setSubscribed(true);
      } catch (err) {
        console.warn('[LiveKit] setSubscribed(true) failed:', err);
      }
    }
  }
}

function logRemoteParticipantDiagnostics(
  room: Room,
  roomName: string,
  reason: string
): void {
  const summary = Array.from(room.remoteParticipants.values()).map((remote) => {
    const videoPubs = Array.from(remote.videoTrackPublications.values()).map(
      (pub) => ({
        trackSid: pub.trackSid,
        source: pub.source,
        isSubscribed: pub.isSubscribed,
        hasTrack: Boolean(pub.track),
        isMuted: pub.isMuted,
      })
    );
    return {
      identity: remote.identity,
      name: remote.name,
      videoTrackPublicationsCount: videoPubs.length,
      videoTrackPublications: videoPubs,
    };
  });

  console.log(
    `[LiveKit] Remote participants & tracks (${reason}) room=${roomName} localIdentity=${room.localParticipant.identity}:`,
    JSON.stringify(summary)
  );
}

function countRemoteVideoPublications(room: Room): number {
  let count = 0;
  room.remoteParticipants.forEach((remote) => {
    count += remote.videoTrackPublications.size;
  });
  return count;
}

let inFlightCameraPermission: Promise<{
  granted: boolean;
  error?: string;
}> | null = null;

function formatLiveKitError(err: unknown, fallback: string): string {
  if (err instanceof Error) {
    const namePrefix =
      err.name && err.name !== 'Error' ? `${err.name}: ` : '';
    return `${namePrefix}${err.message || fallback}`.trim();
  }
  if (typeof err === 'string' && err.trim()) {
    return err.trim();
  }
  if (err && typeof err === 'object') {
    const rec = err as { name?: unknown; message?: unknown };
    const name = typeof rec.name === 'string' ? rec.name : '';
    const msg = typeof rec.message === 'string' ? rec.message : '';
    if (name || msg) {
      return [name, msg].filter(Boolean).join(': ');
    }
  }
  return fallback;
}

export async function ensureLiveKitCameraPermission(): Promise<{
  granted: boolean;
  error?: string;
}> {
  if (Platform.OS === 'web') {
    return { granted: true };
  }
  if (inFlightCameraPermission) {
    return inFlightCameraPermission;
  }

  inFlightCameraPermission = (async () => {
    try {
      const current = await Camera.getCameraPermissionsAsync();
      if (current.granted) {
        return { granted: true };
      }
      const requested = await Camera.requestCameraPermissionsAsync();
      if (requested.granted) {
        return { granted: true };
      }
      return {
        granted: false,
        error:
          requested.canAskAgain === false
            ? 'Camera permission denied permanently. Enable Camera in Android App Settings.'
            : 'Camera permission was not granted.',
      };
    } catch (err) {
      const msg = formatLiveKitError(err, 'Camera permission check failed.');
      console.warn('[LiveKit] Camera permission check error:', msg);
      return { granted: false, error: msg };
    } finally {
      inFlightCameraPermission = null;
    }
  })();

  return inFlightCameraPermission;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fully unpublishes and stops any local LiveKit camera track so Android/iOS
 * releases the hardware Camera2/AVCapture session cleanly with no lingering lock.
 */
async function stopAndUnpublishLocalCamera(room: Room): Promise<boolean> {
  let stoppedAnyTrack = false;

  try {
    await room.localParticipant.setCameraEnabled(false);
  } catch (err) {
    console.warn('[LiveKit] setCameraEnabled(false) warning:', err);
  }

  const videoPubs = Array.from(
    room.localParticipant.videoTrackPublications.values()
  );
  for (const pub of videoPubs) {
    if (pub.source && pub.source !== Track.Source.Camera) continue;
    const localTrack = pub.track as LocalVideoTrack | undefined;
    if (!localTrack) continue;
    stoppedAnyTrack = true;
    try {
      await room.localParticipant.unpublishTrack(localTrack, true);
    } catch (err) {
      console.warn('[LiveKit] unpublishTrack warning:', err);
    }
    try {
      localTrack.stop();
    } catch {
      // Ignore already-stopped track
    }
    try {
      localTrack.mediaStreamTrack?.stop();
    } catch {
      // Ignore already-stopped underlying MediaStreamTrack
    }
  }

  // Give Android Camera2 a brief settle window to release the hardware camera cleanly
  if (stoppedAnyTrack && Platform.OS !== 'web') {
    await sleepMs(160);
  }

  return stoppedAnyTrack;
}

/**
 * Connects the current device to the LiveKit WebRTC room matching `roomName`
 * (`general`, `major-*`, `course-*`, `interest-*`) with camera OFF by default.
 * Works on Android/iOS (native WebRTC) AND Web browsers (standard WebRTC).
 */
export function connectLiveKitVideoRoom(params: {
  roomName: string;
  identity: string;
  name: string;
  onTracksChange: (tracks: LiveRoomVideoTracksMap) => void;
  onConnectionStateChange?: (
    state: LiveKitConnectionState,
    errorMessage?: string
  ) => void;
  onDiagnosticsChange?: (diagnostics: LiveKitDiagnostics) => void;
}): LiveKitVideoSession {
  const {
    roomName,
    identity,
    name,
    onTracksChange,
    onConnectionStateChange,
    onDiagnosticsChange,
  } = params;

  const cleanIdentity = identity.trim();
  if (!cleanIdentity || cleanIdentity === 'current-user') {
    const msg = 'invalid-identity';
    console.error(
      `[LiveKit] Refusing to connect without a unique device identity (got "${identity}").`
    );
    onConnectionStateChange?.('error', msg);
    onDiagnosticsChange?.({
      connectionState: 'error',
      roomName,
      remoteParticipantsCount: 0,
      remoteVideoPubsCount: 0,
      lastError: msg,
    });
    return {
      roomName,
      setCameraState: async () => {},
      recoverAfterForeground: async () => {},
      disconnect: async () => {},
    };
  }

  if (!isLiveKitConfigured()) {
    const msg = 'missing-env';
    console.warn(`[LiveKit] ${msg}`);
    onConnectionStateChange?.('unconfigured', msg);
    onDiagnosticsChange?.({
      connectionState: 'unconfigured',
      roomName,
      remoteParticipantsCount: 0,
      remoteVideoPubsCount: 0,
      lastError: msg,
    });
    return {
      roomName,
      setCameraState: async () => {},
      recoverAfterForeground: async () => {},
      disconnect: async () => {},
    };
  }

  if (!isWebRTCRuntimeAvailable()) {
    const msg = 'no-webrtc';
    console.warn(`[LiveKit] ${msg}`);
    onConnectionStateChange?.('unsupported-runtime', msg);
    onDiagnosticsChange?.({
      connectionState: 'unsupported-runtime',
      roomName,
      remoteParticipantsCount: 0,
      remoteVideoPubsCount: 0,
      lastError: msg,
    });
    return {
      roomName,
      setCameraState: async () => {},
      recoverAfterForeground: async () => {},
      disconnect: async () => {},
    };
  }

  let disposed = false;
  let isConnected = false;
  let connectPromise: Promise<boolean> | null = null;
  let cameraOpQueue: Promise<void> = Promise.resolve();
  let currentState: LiveKitConnectionState = 'connecting';
  let lastError = '';
  let pendingCameraMode: CameraPresenceMode = 'off';
  let pendingDeskFacing: 'front' | 'back' = 'back';
  let activeFacingMode: 'user' | 'environment' | null = null;

  // Video-only multi-peer study room (audio: false, never requests microphone permissions).
  // adaptiveStream: false, dynacast: false, and simulcast: false ensure ALL 3+ peers
  // receive continuous video streams simultaneously without layer-pausing stalls.
  const room = new Room({
    adaptiveStream: false,
    dynacast: false,
    videoCaptureDefaults: {
      resolution: VideoPresets.h540.resolution,
    },
    publishDefaults: {
      simulcast: false,
    },
  });

  const emitDiagnostics = () => {
    if (disposed) return;
    onDiagnosticsChange?.({
      connectionState: currentState,
      roomName,
      remoteParticipantsCount: room.remoteParticipants.size,
      remoteVideoPubsCount: countRemoteVideoPublications(room),
      lastError,
    });
  };

  const setConnState = (
    nextState: LiveKitConnectionState,
    errMsg = ''
  ) => {
    currentState = nextState;
    if (errMsg) {
      lastError = errMsg;
    } else if (nextState === 'connected') {
      lastError = '';
    }
    onConnectionStateChange?.(nextState, errMsg || undefined);
    emitDiagnostics();
  };

  const subscribeAllExistingRemoteVideos = () => {
    for (const remote of room.remoteParticipants.values()) {
      ensureSubscribedToRemoteParticipantVideos(remote, roomName);
    }
  };

  const emitTracks = (reason?: string) => {
    if (disposed) return;
    const tag = reason ?? 'update';
    subscribeAllExistingRemoteVideos();
    const nextTracks = collectActiveCameraTracks(room);
    logRemoteParticipantDiagnostics(room, roomName, tag);
    console.log(
      `[LiveKit] Active camera tracks (${tag}) room=${roomName} total=${Object.keys(nextTracks).length}:`,
      Object.entries(nextTracks).map(
        ([id, ref]) => `${id}:${ref.publication.trackSid || 'pending'}`
      )
    );
    onTracksChange(nextTracks);
    emitDiagnostics();
  };

  room.on(RoomEvent.TrackPublished, (publication, participant) => {
    if (
      publication instanceof RemoteTrackPublication &&
      publication.kind === Track.Kind.Video &&
      !publication.isSubscribed
    ) {
      try {
        publication.setSubscribed(true);
      } catch (err) {
        console.warn('[LiveKit] TrackPublished setSubscribed failed:', err);
      }
    }
    emitTracks(`TrackPublished:${participant.identity}`);
    // Re-check briefly in case publication.track finishes attaching a tick after TrackPublished
    setTimeout(() => {
      if (!disposed) {
        emitTracks(`TrackPublished-recheck:${participant.identity}`);
      }
    }, 450);
  });
  room.on(RoomEvent.TrackUnpublished, (_publication, participant) =>
    emitTracks(`TrackUnpublished:${participant.identity}`)
  );
  room.on(RoomEvent.TrackSubscribed, (_track, _pub, participant) =>
    emitTracks(`TrackSubscribed:${participant.identity}`)
  );
  room.on(RoomEvent.TrackUnsubscribed, (_track, _pub, participant) =>
    emitTracks(`TrackUnsubscribed:${participant.identity}`)
  );
  room.on(
    RoomEvent.TrackSubscriptionStatusChanged,
    (_pub, status, participant) =>
      emitTracks(`TrackSubStatus:${participant.identity}:${status}`)
  );
  room.on(RoomEvent.TrackStreamStateChanged, (_pub, streamState, participant) =>
    emitTracks(`TrackStreamState:${participant.identity}:${streamState}`)
  );
  room.on(RoomEvent.TrackMuted, (_pub, participant) =>
    emitTracks(`TrackMuted:${participant.identity}`)
  );
  room.on(RoomEvent.TrackUnmuted, (_pub, participant) =>
    emitTracks(`TrackUnmuted:${participant.identity}`)
  );
  room.on(RoomEvent.LocalTrackPublished, () => emitTracks('LocalTrackPublished'));
  room.on(RoomEvent.LocalTrackUnpublished, () =>
    emitTracks('LocalTrackUnpublished')
  );
  room.on(RoomEvent.ParticipantConnected, (p) => {
    console.log(`[LiveKit] peer joined room=${roomName}:`, p.identity, p.name);
    ensureSubscribedToRemoteParticipantVideos(p, roomName);
    emitTracks(`ParticipantConnected:${p.identity}`);
  });
  room.on(RoomEvent.ParticipantDisconnected, (p) => {
    console.log(`[LiveKit] peer left room=${roomName}:`, p.identity);
    emitTracks(`ParticipantDisconnected:${p.identity}`);
  });
  room.on(RoomEvent.Reconnected, () => {
    console.log(`[LiveKit] reconnected room=${roomName}`);
    setConnState('connected');
    subscribeAllExistingRemoteVideos();
    emitTracks('Reconnected');
  });
  room.on(RoomEvent.MediaDevicesError, (err) => {
    const msg =
      err instanceof Error ? err.message : 'Camera device failed to start.';
    console.error('[LiveKit] MediaDevicesError:', err);
    setConnState('error', msg);
  });
  room.on(RoomEvent.ConnectionStateChanged, (state) => {
    console.log(`[LiveKit] state=${state} room=${roomName}`);
    if (state === ConnectionState.Connected) {
      isConnected = true;
      setConnState('connected');
      subscribeAllExistingRemoteVideos();
      emitTracks('Connected');
    }
  });
  room.on(RoomEvent.Disconnected, () => {
    isConnected = false;
    if (!disposed) {
      onTracksChange({});
      emitDiagnostics();
    }
  });

  const ensureRoomConnected = async (): Promise<boolean> => {
    if (disposed) return false;
    if (room.state === ConnectionState.Connected) {
      isConnected = true;
      return true;
    }
    if (connectPromise) {
      return connectPromise;
    }

    connectPromise = (async () => {
      try {
        setConnState('connecting');
        console.log(
          `[LiveKit] connecting to ${LIVEKIT_URL} room=${roomName} identity=${cleanIdentity} platform=${Platform.OS}`
        );
        const token = await fetchLiveKitToken({
          roomName,
          identity: cleanIdentity,
          name,
        });
        if (disposed) return false;

        await room.connect(LIVEKIT_URL, token, { autoSubscribe: true });
        if (disposed) {
          await room.disconnect();
          return false;
        }

        isConnected = true;
        console.log(
          `[LiveKit] connected room=${roomName} localIdentity=${room.localParticipant.identity} remotePeers=${room.remoteParticipants.size}`
        );
        setConnState('connected');
        subscribeAllExistingRemoteVideos();
        emitTracks('connected');
        return true;
      } catch (err) {
        isConnected = false;
        if (disposed) return false;
        const msg = formatLiveKitError(err, 'Live video connection failed.');
        console.error('[LiveKit] connect error:', msg, err);
        setConnState('error', `connect: ${msg}`);
        return false;
      } finally {
        connectPromise = null;
      }
    })();

    return connectPromise;
  };

  const runApplyCameraState = async (
    cameraMode: CameraPresenceMode,
    deskFacing: 'front' | 'back' = 'back',
    forceRestart = false
  ) => {
    pendingCameraMode = cameraMode;
    pendingDeskFacing = deskFacing;
    if (disposed) return;

    try {
      if (cameraMode === 'off') {
        activeFacingMode = null;
        lastError = '';
        await stopAndUnpublishLocalCamera(room);
        if (!disposed && room.state === ConnectionState.Connected) {
          setConnState('connected');
        }
        emitTracks('camera-off');
        return;
      }

      // Clear any previous error immediately when retrying to turn the camera ON
      lastError = '';
      if (room.state === ConnectionState.Connected) {
        setConnState('connected');
      }

      const connected = await ensureRoomConnected();
      if (disposed || !connected) return;

      const permResult = await ensureLiveKitCameraPermission();
      if (!permResult.granted) {
        const permMsg = permResult.error || 'camera-permission-denied';
        console.error('[LiveKit] camera permission failed:', permMsg);
        setConnState('error', permMsg);
        return;
      }

      const desiredFacing: 'user' | 'environment' =
        cameraMode === 'desk'
          ? deskFacing === 'front'
            ? 'user'
            : 'environment'
          : 'user';

      const existingPub = room.localParticipant.getTrackPublication(
        Track.Source.Camera
      );
      const existingVideoTrack = existingPub?.track as
        | LocalVideoTrack
        | undefined;
      const trackReadyState = existingVideoTrack?.mediaStreamTrack?.readyState;
      const hasHealthyTrack = Boolean(
        existingVideoTrack &&
          !existingPub?.isMuted &&
          trackReadyState !== 'ended'
      );

      if (hasHealthyTrack && !forceRestart && activeFacingMode === desiredFacing) {
        setConnState('connected');
        emitTracks('camera-already-active');
        return;
      }

      if (hasHealthyTrack && !forceRestart && Platform.OS === 'web') {
        console.log(
          `[LiveKit] restarting web camera track facingMode=${desiredFacing}`
        );
        await existingVideoTrack!.restartTrack({
          facingMode: desiredFacing,
          resolution: VideoPresets.h540.resolution,
        });
        activeFacingMode = desiredFacing;
      } else {
        // On Android/iOS (or when recovering a stale/ended track), fully stop & unpublish
        // any lingering local camera track first so Camera2 opens cleanly without errors.
        if (existingVideoTrack || forceRestart || Platform.OS !== 'web') {
          await stopAndUnpublishLocalCamera(room);
          if (disposed) return;
        }

        console.log(
          `[LiveKit] enabling camera track (video-only, no mic) facingMode=${desiredFacing} room=${roomName} platform=${Platform.OS}`
        );
        await room.localParticipant.setCameraEnabled(true, {
          facingMode: desiredFacing,
          resolution: VideoPresets.h540.resolution,
        });
        activeFacingMode = desiredFacing;
      }

      setConnState('connected');
      emitTracks('camera-on');
    } catch (err) {
      activeFacingMode = null;
      await stopAndUnpublishLocalCamera(room);
      const msg = formatLiveKitError(err, 'Unable to start live camera.');
      console.error('[LiveKit] setCameraState error:', msg, err);
      setConnState('error', `cam: ${msg}`);
    }
  };

  // Serialize camera state transitions so OFF -> ON or foreground recovery never races Camera2
  const enqueueCameraOp = (
    cameraMode: CameraPresenceMode,
    deskFacing: 'front' | 'back' = 'back',
    forceRestart = false
  ): Promise<void> => {
    pendingCameraMode = cameraMode;
    pendingDeskFacing = deskFacing;
    cameraOpQueue = cameraOpQueue
      .catch(() => {})
      .then(() => runApplyCameraState(cameraMode, deskFacing, forceRestart));
    return cameraOpQueue;
  };

  void (async () => {
    const connected = await ensureRoomConnected();
    if (!connected || disposed) return;
    if (pendingCameraMode !== 'off') {
      await enqueueCameraOp(pendingCameraMode, pendingDeskFacing, false);
    }
  })();

  return {
    roomName,
    setCameraState: (cameraMode, deskFacing = 'back') =>
      enqueueCameraOp(cameraMode, deskFacing, false),
    recoverAfterForeground: (cameraMode, deskFacing = 'back') =>
      enqueueCameraOp(cameraMode, deskFacing, cameraMode !== 'off'),
    disconnect: async () => {
      if (disposed) return;
      disposed = true;
      isConnected = false;
      activeFacingMode = null;
      await stopAndUnpublishLocalCamera(room);
      try {
        await room.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      onTracksChange({});
    },
  };
}
