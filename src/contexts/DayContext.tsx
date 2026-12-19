import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * State for the global Liturgical Day context.
 * Drives the content displayed throughout the app based on the Coptic calendar.
 */
interface DayContextState {
    /** The Gregorian date string (e.g., '2024-03-23') */
    selectedDate: string;
    /** The resolved Coptic date string (e.g., '14 Baramhat 1740') */
    resolvedCopticDate: string;
    /** The liturgical season (e.g., 'The Great Fast') */
    resolvedSeason: string;
    /** Array of liturgical readings (Gospel, Epistles, etc.) for the day */
    resolvedReadings: any[];
    /** Updates the global context with new liturgical data */
    setDateContext: (date: string, coptic: string, season: string, readings: any[]) => void;
    /** Triggers a navigation to change the active date */
    changeDate: (newDate: string) => void;
}

const DayContext = createContext<DayContextState | undefined>(undefined);

/**
 * Provides liturgical date context to the entire application.
 * Persists the selected date in LocalStorage to maintain continuity.
 */
export function DayProvider({ children }: { children: React.ReactNode }) {
    const [selectedDate, setSelectedDate] = useState<string>('');
    const [resolvedCopticDate, setResolvedCopticDate] = useState<string>('');
    const [resolvedSeason, setResolvedSeason] = useState<string>('');
    const [resolvedReadings, setResolvedReadings] = useState<any[]>([]);

    const { pathname, search } = useLocation();
    const navigate = useNavigate();
    const checkedInitialRoute = useRef(false);

    useEffect(() => {
        if (checkedInitialRoute.current) return;
        checkedInitialRoute.current = true;
        // In HashRouter, the dashboard and both display windows share the outer pathname.
        if (pathname !== '/') return;
        const params = new URLSearchParams(search);
        if (params.get('day') || params.get('date')) return;
        const storedDate = localStorage.getItem('hos_selected_date');
        if (storedDate && /^\d{4}-\d{2}-\d{2}$/.test(storedDate)) {
            params.set('day', storedDate);
            navigate({ pathname: '/', search: `?${params}` }, { replace: true });
        }
    }, [pathname, search, navigate]);

    const setDateContext = (date: string, coptic: string, season: string, readings: any[]) => {
        setSelectedDate(date);
        setResolvedCopticDate(coptic);
        setResolvedSeason(season);
        setResolvedReadings(readings);
    };

    const changeDate = (newDate: string) => {
        localStorage.setItem('hos_selected_date', newDate);
        navigate({ pathname: '/', search: `?${new URLSearchParams({ day: newDate })}` });
    };

    return (
        <DayContext.Provider value={{ selectedDate, resolvedCopticDate, resolvedSeason, resolvedReadings, setDateContext, changeDate }}>
            {children}
        </DayContext.Provider>
    );
}

/**
 * Custom hook to access the DayContext.
 * Must be used within a DayProvider.
 */
export function useDayContext() {
    const context = useContext(DayContext);
    if (!context) {
        throw new Error('useDayContext must be used within a DayProvider');
    }
    return context;
}
