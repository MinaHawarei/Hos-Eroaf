import React, { useState } from 'react';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Calendar } from 'lucide-react';

interface DateSelectorProps {
    currentDate: string; // YYYY-MM-DD
    onDateChange: (date: string) => void;
}

export function DateSelector({ currentDate, onDateChange }: DateSelectorProps) {
    const [date, setDate] = useState(currentDate);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onDateChange(date);
    };

    return (
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <div className="relative">
                <Calendar className="absolute end-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    aria-label="تاريخ اليوم"
                    className="w-[9.5rem] border-border bg-card pe-8 ps-2.5 text-sm"
                    required
                />
            </div>
            <Button
                type="submit"
                size="sm"
                variant="outline"
                title="انتقال إلى التاريخ المختار"
                aria-label="انتقال إلى التاريخ المختار"
                className="h-9 shrink-0 rounded-[10px] px-4 text-sm font-semibold"
            >
                اعرض
            </Button>
        </form>
    );
}
