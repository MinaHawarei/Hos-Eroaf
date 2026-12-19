import { useEffect, useCallback, useState, useRef } from 'react';
import type { DisplayKind, DisplayStage, StageSize, VisiblePage } from '@/core/presentation/presentationPages';
import { settingsManager } from '@/services/settingsService';

const CHANNEL_NAME = 'presentation_sync';
let nextSequence = 0;

export type DisplayMode = 'normal' | 'chroma';

export interface SyncState {
    slideId: string;
    sectionName: string;
    activeAlternativeIndex: number;
    currentSlideIndex: number;
    totalSlides: number;
    effectiveFontSize: number;
    readerPageIndex: number;
    pageCount: number;
    visiblePage: VisiblePage;
    displayMode: DisplayMode;
    timestamp: number;
}

export interface SyncMessage {
    id: string;
    seq: number;
    type: 'SYNC_STATE' | 'SOURCE_HELLO' | 'SOURCE_STATUS' | 'CLOSE_MIRRORS' | 'MIRROR_READY' | 'MIRROR_CLOSED' | 'DISPLAY_STAGE';
    payload?: SyncState;
    status?: 'idle' | 'loading';
    stage?: DisplayStage;
    windowId?: string;
}

/**
 * useSync Hook
 * 
 * Manages real-time synchronization between the Master control window and multiple 
 * Mirror/Chroma windows using Electron IPC, or BroadcastChannel in a web browser.
 * Browser updates carry a sequence number to drop out-of-order state.
 * 
 * Supports:
 * - Source mode: The Master window that broadcasts state changes.
 * - Receiver mode: Mirror windows that listen for and apply the state.
 */
export function useSync(mode: 'source' | 'receiver' = 'source', displayKind?: DisplayKind) {
    const [state, setState] = useState<SyncState | null>(null);
    const sendRef = useRef<((msg: SyncMessage) => void) | null>(null);
    const [mirrorCount, setMirrorCount] = useState(0);
    const [sourceStatus, setSourceStatus] = useState<'idle' | 'loading'>('idle');
    const [stages, setStages] = useState<Record<string, DisplayStage>>({});
    const localStage = useRef<DisplayStage | null>(null);
    const lastStatusRef = useRef<'idle' | 'loading'>('idle');
    const knownDisplaysRef = useRef(new Set<string>());
    const browserDisplayId = useRef(`display-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    const lastPayloadRef = useRef<Omit<SyncState, 'timestamp'> | null>(null);
    const lastAppliedRef = useRef({ timestamp: 0, seq: 0 });

    const createMessage = useCallback((type: SyncMessage['type'], payload?: SyncState): SyncMessage => {
        const seq = ++nextSequence;
        return {
            id: `${Date.now()}-${seq}-${Math.random().toString(36).slice(2, 9)}`,
            seq,
            type,
            payload,
        };
    }, []);

    const sendState = useCallback((payload: Omit<SyncState, 'timestamp'>) => {
        sendRef.current?.(createMessage('SYNC_STATE', { ...payload, timestamp: Date.now() }));
    }, [createMessage]);

    useEffect(() => {
        const ipc = window.electronAPI?.sync;
        const channel = !ipc && typeof BroadcastChannel !== 'undefined'
            ? new BroadcastChannel(CHANNEL_NAME)
            : null;
        const send = (msg: SyncMessage) => {
            if (ipc) ipc.broadcast(msg);
            else channel?.postMessage(msg);
        };
        sendRef.current = send;

        const onMessage = (msg: SyncMessage) => {
            if (!msg || typeof msg !== 'object') return;
            if (mode === 'receiver') {
                if (msg.type === 'SYNC_STATE' && msg.payload) {
                    // A single IPC sender preserves order, including when the controller reloads.
                    if (!ipc && typeof msg.seq === 'number') {
                        const last = lastAppliedRef.current;
                        if (msg.payload.timestamp < last.timestamp || (msg.payload.timestamp === last.timestamp && msg.seq <= last.seq)) return;
                        lastAppliedRef.current = { timestamp: msg.payload.timestamp, seq: msg.seq };
                    }
                    setState(msg.payload);
                } else if (msg.type === 'SOURCE_HELLO') {
                    send({ ...createMessage('MIRROR_READY'), windowId: browserDisplayId.current });
                    if (localStage.current) send({ ...createMessage('DISPLAY_STAGE'), stage: localStage.current, windowId: browserDisplayId.current });
                } else if (msg.type === 'SOURCE_STATUS') {
                    setState(null);
                    setSourceStatus(msg.status === 'loading' ? 'loading' : 'idle');
                } else if (msg.type === 'CLOSE_MIRRORS') {
                    window.close();
                }
                return;
            }

            if (typeof msg.windowId !== 'string') return;
            if (msg.type === 'MIRROR_READY') {
                knownDisplaysRef.current.add(msg.windowId);
                setMirrorCount(knownDisplaysRef.current.size);
                // Readiness can repeat after a display reload, so always send the current slide.
                if (lastPayloadRef.current) sendState(lastPayloadRef.current);
                else send({ ...createMessage('SOURCE_STATUS'), status: lastStatusRef.current });
            } else if (msg.type === 'DISPLAY_STAGE' && msg.stage) {
                const { kind, width, height } = msg.stage;
                if ((kind !== 'mirror' && kind !== 'chroma') || !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 16000 || height > 16000) return;
                const id = msg.windowId;
                setStages(prev => {
                    const known = prev[id];
                    return known?.kind === kind && known.width === width && known.height === height ? prev : { ...prev, [id]: { kind, width, height } };
                });
            } else if (msg.type === 'MIRROR_CLOSED') {
                const id = msg.windowId;
                setStages(prev => {
                    if (!(id in prev)) return prev;
                    const next = { ...prev };
                    delete next[id];
                    return next;
                });
                knownDisplaysRef.current.delete(msg.windowId);
                setMirrorCount(knownDisplaysRef.current.size);
            }
        };

        const unlisten = ipc?.onUpdate(onMessage);
        if (channel) channel.onmessage = (event) => onMessage(event.data);

        const sendBrowserClose = () => {
            send({ ...createMessage('MIRROR_CLOSED'), windowId: browserDisplayId.current });
        };

        if (mode === 'receiver') {
            // Install the listener first so the controller can immediately replay the live slide.
            send({ ...createMessage('MIRROR_READY'), windowId: browserDisplayId.current });
            if (localStage.current) send({ ...createMessage('DISPLAY_STAGE'), stage: localStage.current, windowId: browserDisplayId.current });
            // Native windows report closure from Electron main, even when the page cannot run JS.
            if (channel) window.addEventListener('beforeunload', sendBrowserClose);
        } else {
            send(createMessage('SOURCE_HELLO'));
        }

        return () => {
            if (mode === 'source') send({ ...createMessage('SOURCE_STATUS'), status: 'idle' });
            sendRef.current = null;
            window.removeEventListener('beforeunload', sendBrowserClose);
            unlisten?.();
            channel?.close();
        };
    }, [mode, createMessage, sendState]);

    /** Broadcasts the current state to all connected mirrors/receivers */
    const broadcast = useCallback((payload: Omit<SyncState, 'timestamp'>) => {
        if (mode === 'source') {
            lastPayloadRef.current = payload;
            sendState(payload);
        }
    }, [mode, sendState]);

    const broadcastStatus = useCallback((status: 'idle' | 'loading') => {
        if (mode !== 'source') return;
        lastPayloadRef.current = null;
        lastStatusRef.current = status;
        sendRef.current?.({ ...createMessage('SOURCE_STATUS'), status });
    }, [createMessage, mode]);

    const reportStage = useCallback((size: StageSize) => {
        if (!displayKind || !size.width || !size.height) return;
        const old = localStage.current;
        if (old?.width === size.width && old.height === size.height && old.kind === displayKind) return;
        const stage = { ...size, kind: displayKind };
        localStage.current = stage;
        sendRef.current?.({ ...createMessage('DISPLAY_STAGE'), stage, windowId: browserDisplayId.current });
    }, [displayKind, createMessage]);

    /** Commands all open mirror windows to close themselves */
    const closeMirrors = useCallback(() => {
        if (mode === 'source') sendRef.current?.(createMessage('CLOSE_MIRRORS'));
    }, [mode, createMessage]);

    /** 
     * Opens a new Mirror window. 
     * Uses native Electron multi-window placement on external monitor when available.
     */
    const openMirrorWindow = useCallback(async () => {
        if (typeof window !== 'undefined' && window.electronAPI?.window?.openMirror) {
            await window.electronAPI.window.openMirror();
            return null;
        }

        let left = window.screen.width;
        let top = 0;
        let width = window.screen.availWidth;
        let height = window.screen.availHeight;

        try {
            if ('getScreenDetails' in window) {
                const screenDetails = await (window as any).getScreenDetails();
                const externalScreen = screenDetails.screens.find(
                    (s: any) => s !== screenDetails.currentScreen
                );
                if (externalScreen) {
                    left = externalScreen.availLeft;
                    top = externalScreen.availTop;
                    width = externalScreen.availWidth;
                    height = externalScreen.availHeight;
                }
            }
        } catch (e) {
            console.warn('Could not get screen details for multi-display placement:', e);
        }

        const features = `width=${width},height=${height},top=${top},left=${left},menubar=no,toolbar=no,location=no,status=no,scrollbars=no,resizable=yes`;
        // HashRouter reads location.hash — a path-only URL ('/presentation/mirror')
        // opens the app at route '/' (the whole dashboard) instead of the
        // presentation-only mirror screen. Build the URL with the hash route.
        const mirrorUrl = `${window.location.origin}${window.location.pathname}#/presentation/mirror`;
        return window.open(mirrorUrl, `hos-erof-mirror-${Date.now()}`, features);
    }, []);

    /** 
     * Opens a new Chroma Key window for broadcast software (like OBS).
     */
    const openChromaWindow = useCallback(async () => {
        if (typeof window !== 'undefined' && window.electronAPI?.window?.openChroma) {
            await window.electronAPI.window.openChroma(settingsManager.getSettings().chromaBackground);
            return null;
        }

        let left = window.screen.width;
        let top = 0;
        let width = window.screen.availWidth;
        let height = window.screen.availHeight;

        try {
            if ('getScreenDetails' in window) {
                const screenDetails = await (window as any).getScreenDetails();
                const externalScreen = screenDetails.screens.find(
                    (s: any) => s !== screenDetails.currentScreen
                );
                if (externalScreen) {
                    left = externalScreen.availLeft;
                    top = externalScreen.availTop;
                    width = externalScreen.availWidth;
                    height = externalScreen.availHeight;
                }
            }
        } catch (e) {
            console.warn('Could not get screen details for chroma display placement:', e);
        }

        const features = `width=${width},height=${height},top=${top},left=${left},menubar=no,toolbar=no,location=no,status=no,scrollbars=no,resizable=yes`;
        const chromaUrl = `${window.location.origin}${window.location.pathname}#/presentation/croma`;
        return window.open(chromaUrl, `hos-erof-chroma-${Date.now()}`, features);
    }, []);

    return { 
        state, sourceStatus, stages, reportStage, broadcastStatus,
        broadcast, 
        closeMirrors, 
        openMirrorWindow,
        openChromaWindow,
        mirrorCount,
        hasMirrors: mirrorCount > 0
    };
}
