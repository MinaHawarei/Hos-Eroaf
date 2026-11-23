import { MatchResult } from './TranscriptMatchingService';

interface SessionData {
  dayKey: string;
  history: MatchResult[];
  currentMode: string;
  lastLineId: number | null;
}

export class ListeningSessionService {
  private static readonly WINDOW_SIZE = 3;
  private sessions = new Map<string, SessionData>();

  public startSession(sessionId: string, dayKey: string): void {
    this.sessions.set(sessionId, {
      dayKey,
      history: [],
      currentMode: 'arabic',
      lastLineId: null,
    });
  }

  public getDayKey(sessionId: string): string | null {
    return this.sessions.get(sessionId)?.dayKey ?? null;
  }

  public processResult(sessionId: string, matchResult: MatchResult): MatchResult {
    const session = this.sessions.get(sessionId);
    if (!session) return matchResult;

    session.history.push(matchResult);
    if (session.history.length > ListeningSessionService.WINDOW_SIZE) {
      session.history.shift();
    }

    const modes = session.history.map((h) => h.mode);
    const uniqueModes = new Set(modes);
    if (uniqueModes.size === 1) {
      session.currentMode = modes[0];
    }

    session.lastLineId = matchResult.lineId ?? session.lastLineId;

    return {
      lineId: session.lastLineId,
      mode: session.currentMode,
      confidence: matchResult.confidence,
    };
  }
}
