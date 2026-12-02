import { useEffect, useCallback, useState, useRef } from 'react';

const CHANNEL_NAME = 'presentation_sync';

export type DisplayMode = 'normal' | 'chroma';

/**
 * Global synchronization state that defines exactly what is being 
 * displayed on all presentation screens (Master, Mirror, Chroma).
 */
export interface SyncState {
    /** Unique ID of the current slide */
    slideId: string;
    /** The actual slide object data */
    currentSlide: any;
    /** If the slide has multiple versions (alternatives), which one is selected */
    activeAlternativeIndex: number;
    /** Index of the slide within its section or overall list */
    currentSlideIndex: number;
    /** Total number of slides in the current context */
    totalSlides: number;
    /** Current Coptic date (for header sync) */
    copticDate?: string;
    /** Liturgical season label (e.g., 'Great Lent') */
    seasonLabel?: string;
    /** Computed font size in pixels (synchronized across displays) */
    effectiveFontSize: number;
    /** CSS zoom scale for manual viewport overrides */
    zoomScale?: number;
    /** Which 'page' of a large split slide is currently visible */
    readerPageIndex: number;
    /** The target display mode: 'normal' (Mirror) or 'chroma' (Broadcast) */
    displayMode: DisplayMode;
    /** High-res timestamp to ensure state freshness and avoid race conditions */
    timestamp: number;
}

export interface SyncMessage<T = any> {
    id: string;
    seq: number;
    type: 'SYNC_STATE' | 'CLOSE_MIRRORS' | 'MIRROR_READY' | 'MIRROR_CLOSED';
    payload?: T;
}

/**
 * useSync Hook
 * 
 * Manages real-time synchronization between the Master control window and multiple 
 * Mirror/Chroma windows using both BroadcastChannel and Electron IPC relay.
 * Includes unique message IDs and monotonic sequence numbers to drop duplicates.
 * 
 * Supports:
 * - Source mode: The Master window that broadcasts state changes.
 * - Receiver mode: Mirror windows that listen for and apply the state.
 */
export function useSync(mode: 'source' | 'receiver' = 'source') {
    const [state, setState] = useState<SyncState | null>(null);
    const channelRef = useRef<BroadcastChannel | null>(null);
    const [mirrorCount, setMirrorCount] = useState(0);
    const lastPayloadRef = useRef<Omit<SyncState, 'timestamp'> | null>(null);

    // Sequence & deduplication tracking
    const seqCounterRef = useRef<number>(0);
    const lastAppliedSeqRef = useRef<number>(0);
    const seenIdsRef = useRef<Set<string>>(new Set());

    const shouldProcessMessage = useCallback((msg: any): boolean => {
        if (!msg || typeof msg !== 'object') return false;

        // Check unique message id
        if (msg.id && typeof msg.id === 'string') {
            if (seenIdsRef.current.has(msg.id)) {
                return false; // Duplicate message already received (via channel or IPC)
            }
            seenIdsRef.current.add(msg.id);
            // Keep seenIds bounded to last 200 IDs to avoid memory leaks
            if (seenIdsRef.current.size > 200) {
                const first = seenIdsRef.current.values().next().value;
                if (first) seenIdsRef.current.delete(first);
            }
        }

        // Monotonic sequence check for state updates
        if (msg.type === 'SYNC_STATE' && typeof msg.seq === 'number') {
            if (msg.seq <= lastAppliedSeqRef.current) {
                return false; // Stale or out-of-order state update
            }
            lastAppliedSeqRef.current = msg.seq;
        }

        return true;
    }, []);

    const createMessage = useCallback((type: SyncMessage['type'], payload?: any): SyncMessage => {
        seqCounterRef.current += 1;
        const id = `${Date.now()}-${seqCounterRef.current}-${Math.random().toString(36).slice(2, 9)}`;
        return {
            id,
            seq: seqCounterRef.current,
            type,
            payload,
        };
    }, []);

    useEffect(() => {
        const channel = new BroadcastChannel(CHANNEL_NAME);
        channelRef.current = channel;

        const handleIncoming = (msg: any) => {
            if (!shouldProcessMessage(msg)) return;

            if (mode === 'receiver') {
                if (msg.type === 'SYNC_STATE' && msg.payload) {
                    setState(msg.payload);
                } else if (msg.type === 'CLOSE_MIRRORS') {
                    window.close();
                }
            } else {
                // Source mode
                if (msg.type === 'MIRROR_READY') {
                    setMirrorCount(prev => prev + 1);
                    if (lastPayloadRef.current) {
                        const fullPayload = { ...lastPayloadRef.current, timestamp: Date.now() };
                        const updateMsg = createMessage('SYNC_STATE', fullPayload);
                        channelRef.current?.postMessage(updateMsg);
                        if (typeof window !== 'undefined' && window.electronAPI?.sync?.broadcast) {
                            window.electronAPI.sync.broadcast(updateMsg);
                        }
                    }
                } else if (msg.type === 'MIRROR_CLOSED') {
                    setMirrorCount(prev => Math.max(0, prev - 1));
                }
            }
        };

        let unlistenIpc: (() => void) | undefined;
        if (typeof window !== 'undefined' && window.electronAPI?.sync?.onUpdate) {
            unlistenIpc = window.electronAPI.sync.onUpdate((msg: any) => {
                handleIncoming(msg);
            });
        }

        channel.onmessage = (event) => {
            handleIncoming(event.data);
        };

        if (mode === 'receiver') {
            // Notify source that mirror is ready to receive state
            const readyMsg = createMessage('MIRROR_READY');
            channel.postMessage(readyMsg);
            if (typeof window !== 'undefined' && window.electronAPI?.sync?.broadcast) {
                window.electronAPI.sync.broadcast(readyMsg);
            }
        }

        return () => {
            channel.close();
            if (unlistenIpc) unlistenIpc();
        };
    }, [mode, shouldProcessMessage, createMessage]);

    /** Broadcasts the current state to all connected mirrors/receivers */
    const broadcast = useCallback((payload: Omit<SyncState, 'timestamp'>) => {
        if (mode === 'source') {
            lastPayloadRef.current = payload;
            const fullPayload = { ...payload, timestamp: Date.now() };
            const msg = createMessage('SYNC_STATE', fullPayload);

            if (channelRef.current) {
                channelRef.current.postMessage(msg);
            }
            if (typeof window !== 'undefined' && window.electronAPI?.sync?.broadcast) {
                window.electronAPI.sync.broadcast(msg);
            }
        }
    }, [mode, createMessage]);

    /** Commands all open mirror windows to safely close themselves */
    const closeMirrors = useCallback(() => {
        if (mode === 'source') {
            const msg = createMessage('CLOSE_MIRRORS');
            if (channelRef.current) {
                channelRef.current.postMessage(msg);
            }
            if (typeof window !== 'undefined' && window.electronAPI?.sync?.broadcast) {
                window.electronAPI.sync.broadcast(msg);
            }
        }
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
            await window.electronAPI.window.openChroma();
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
        state, 
        broadcast, 
        closeMirrors, 
        openMirrorWindow,
        openChromaWindow,
        mirrorCount,
        hasMirrors: mirrorCount > 0
    };
}
