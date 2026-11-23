import { ListeningSessionService } from '@/core/stt/ListeningSessionService';
import { MockSttProvider } from '@/core/stt/MockSttProvider';
import { TranscriptMatchingService, MatchResult, MatchableLine } from '@/core/stt/TranscriptMatchingService';
import { TranscriptNormalizationService } from '@/core/stt/TranscriptNormalizationService';

export class ListeningCoordinator {
    private stt = new MockSttProvider();
    private normalization = new TranscriptNormalizationService();
    private matcher = new TranscriptMatchingService();
    private sessionService = new ListeningSessionService();

    public startSession(dayKey: string): string {
        const sessionId = `stt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        this.sessionService.startSession(sessionId, dayKey);
        return sessionId;
    }

    public processAudioChunk(
        sessionId: string,
        audioData: string,
        lines: MatchableLine[] = []
    ): MatchResult {
        const rawText = this.stt.transcript(audioData);
        const normalized = this.normalization.normalize(rawText);
        const match = this.matcher.findBestMatch(normalized, lines);
        return this.sessionService.processResult(sessionId, match);
    }

    public stopSession(_sessionId: string): void {
        // Session cleanup if needed
    }
}

export const listeningCoordinator = new ListeningCoordinator();
