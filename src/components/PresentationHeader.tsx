import type { ReactNode } from 'react';

interface PresentationHeaderProps {
    title: string;
    startControls: ReactNode;
    endControls: ReactNode;
    hideControls?: boolean;
}

/** The in-flow controller heading keeps the stage below the actual header, including when the title wraps. */
export function PresentationHeader({ title, startControls, endControls, hideControls }: PresentationHeaderProps) {
    return (
        <header className="hos-show-header" data-hide-controls={hideControls || undefined}>
            <div className="hos-show-controls hos-show-start">{startControls}</div>
            <h1 className="slide-section-header hos-show-title text-center">
                <span className="ornament" aria-hidden="true" />
                <span className="hos-show-title-text">{title}</span>
                <span className="ornament" aria-hidden="true" />
            </h1>
            <div className="hos-show-controls hos-show-end">{endControls}</div>
            <div className="ornamental-rule hos-show-rule" aria-hidden="true"><span className="ornament-diamond" /></div>
        </header>
    );
}
