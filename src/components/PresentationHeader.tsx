import type { ReactNode } from 'react';

interface PresentationHeaderProps {
    title: string;
    /** Replaces the title text in the title's own place and style (the phone's section menu). */
    titleSlot?: ReactNode;
    startControls: ReactNode;
    endControls: ReactNode;
    hideControls?: boolean;
    /** Phone Agpeya: the title slot sits on the controls' row, between the two buttons. */
    inlineTitle?: boolean;
}

/** The in-flow controller heading keeps the stage below the actual header, including when the title wraps. */
export function PresentationHeader({ title, titleSlot, startControls, endControls, hideControls, inlineTitle }: PresentationHeaderProps) {
    return (
        <header className="hos-show-header" data-hide-controls={hideControls || undefined} data-title-inline={inlineTitle || undefined}>
            <div className="hos-show-controls hos-show-start">{startControls}</div>
            <h1 className="slide-section-header hos-show-title text-center">
                <span className="ornament" aria-hidden="true" />
                {titleSlot ?? <span className="hos-show-title-text">{title}</span>}
                <span className="ornament" aria-hidden="true" />
            </h1>
            <div className="hos-show-controls hos-show-end">{endControls}</div>
            <div className="ornamental-rule hos-show-rule" aria-hidden="true"><span className="ornament-diamond" /></div>
        </header>
    );
}
