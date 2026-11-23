import { useState, useRef, useEffect } from 'react';
import { listeningCoordinator } from '@/services/listeningService';
import type { MatchResult, MatchableLine } from '@/core/stt/TranscriptMatchingService';

export type ListeningResult = MatchResult;

export function useListening(dayKey: string, lines: MatchableLine[] = []) {
    const [isListening, setIsListening] = useState(false);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [result, setResult] = useState<ListeningResult>({
        lineId: null,
        mode: 'arabic',
        confidence: 0,
    });
    const [error, setError] = useState<string | null>(null);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const linesRef = useRef<MatchableLine[]>(lines);

    useEffect(() => {
        linesRef.current = lines;
    }, [lines]);

    const startListening = async () => {
        try {
            const sid = listeningCoordinator.startSession(dayKey);
            setSessionId(sid);

            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;

            mediaRecorder.onstop = () => {
                stream.getTracks().forEach(track => track.stop());
            };

            const processChunk = () => {
                if (!sid) return;
                // STT in-process matching against liturgical lines
                const chunkResult = listeningCoordinator.processAudioChunk(
                    sid,
                    'CHUNK_DATA',
                    linesRef.current
                );
                setResult(chunkResult);
            };

            mediaRecorder.start();
            setIsListening(true);
            setError(null);

            // Record and process every 4 seconds as per requirements
            intervalRef.current = setInterval(() => {
                if (mediaRecorder.state === 'recording') {
                    mediaRecorder.requestData();
                }
                processChunk();
            }, 4000);

        } catch (err) {
            console.error('Listening failed', err);
            setError('تعذر الوصول إلى الميكروفون');
        }
    };

    const stopListening = async () => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }

        setIsListening(false);
        if (sessionId) {
            listeningCoordinator.stopSession(sessionId);
        }
        setSessionId(null);
        setResult({ lineId: null, mode: 'arabic', confidence: 0 });
    };

    return { isListening, startListening, stopListening, result, error };
}
