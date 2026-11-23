export interface SttProviderInterface {
  transcript(audioData: string): string;
}

export class MockSttProvider implements SttProviderInterface {
  public transcript(audioData: string): string {
    // For MVP/testing, returns the string directly as transcription
    return audioData;
  }
}
