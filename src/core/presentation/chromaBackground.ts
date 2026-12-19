export type ChromaBackground = 'green' | 'black';
export const chromaColors = { green: '#00b140', black: '#000000' } as const;

export function normalizeChromaBackground(value: unknown): ChromaBackground {
    return value === 'black' ? 'black' : 'green';
}
