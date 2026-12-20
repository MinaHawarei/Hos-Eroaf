import { version as appVersion } from '../../package.json';
import { useAppearance, type Appearance } from '@/composables/useAppearance';
import { Head, Link, usePage } from '@/lib/router';
import { Segmented } from '@/components/ui/choice';
import {
    BookOpen,
    ChevronLeft,
    Home,
    Menu,
    Monitor,
    Moon,
    Settings,
    Sun,
    X,
} from 'lucide-react';
import React, { useState, useMemo } from 'react';

type Props = {
    title?: string;
    breadcrumbs?: Array<{ label: string; href?: string }>;
    children: React.ReactNode;
};

export default function HosLayout({ title = '', breadcrumbs = [], children }: Props) {
    const { url } = usePage();
    const { appearance, updateAppearance } = useAppearance();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    // Navigation items — all in Arabic
    const navItems = useMemo(() => [
        { label: 'الرئيسية', href: '/', icon: Home },
        { label: 'الإعدادات', href: '/settings', icon: Settings },
    ], []);

    // Theme options
    const themeOptions: Array<{ value: Appearance; icon: any; label: string }> = [
        { value: 'light', icon: Sun, label: 'فاتح' },
        { value: 'dark', icon: Moon, label: 'داكن' },
        { value: 'system', icon: Monitor, label: 'تلقائي' },
    ];

    const toggleMobileMenu = () => setMobileMenuOpen(!mobileMenuOpen);

    return (
        <>
            <Head title={title} />

            <div className="min-h-screen bg-background text-foreground" dir="rtl">
                {/* Top Navigation Bar */}
                <header className="sticky top-0 z-50 w-full border-b border-border bg-card/85 backdrop-blur-xl">
                    <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
                        {/* Logo + Brand */}
                        <Link href="/" className="flex items-center gap-2.5 transition-opacity hover:opacity-80">
                            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-b from-primary to-primary/75 text-primary-foreground shadow-sm">
                                <BookOpen className="h-5 w-5" />
                            </div>
                            <div className="flex flex-col">
                                <span className="font-serif text-[19px] font-bold leading-tight">
                                    هوس إيروف
                                </span>
                                <span className="text-[10px] leading-none tracking-wide text-muted-foreground">
                                    القراءات الكنسية
                                </span>
                            </div>
                        </Link>

                        {/* Desktop Navigation */}
                        <nav className="hidden items-center gap-1 md:flex">
                            {navItems.map((item) => (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`rounded-full px-3 py-1.5 text-sm transition-colors ${url === item.href
                                        ? 'bg-secondary font-semibold text-foreground'
                                        : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
                                        }`}
                                >
                                    {item.label}
                                </Link>
                            ))}
                        </nav>

                        {/* Actions */}
                        <div className="flex items-center gap-2">
                            <Segmented<Appearance>
                                label="مظهر التطبيق"
                                value={appearance}
                                onChange={updateAppearance}
                                options={themeOptions.map((opt) => ({
                                    value: opt.value,
                                    label: '',
                                    icon: <opt.icon className="h-3.5 w-3.5" />,
                                }))}
                                className="hidden sm:inline-flex"
                            />

                            <Link
                                href="/settings"
                                aria-label="الإعدادات"
                                className="hidden h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:text-foreground sm:flex"
                            >
                                <Settings className="h-4 w-4" />
                            </Link>

                            {/* Mobile Menu Toggle */}
                            <button
                                onClick={toggleMobileMenu}
                                aria-label="القائمة"
                                className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground md:hidden"
                            >
                                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                            </button>
                        </div>
                    </div>

                    {/* Mobile Navigation */}
                    {mobileMenuOpen && (
                        <div className="border-t border-border bg-card px-4 pb-4 pt-2 md:hidden animate-in fade-in slide-in-from-top-2 duration-200">
                            <nav className="flex flex-col gap-1">
                                {navItems.map((item) => (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${url === item.href
                                            ? 'bg-primary/10 text-primary'
                                            : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                                            }`}
                                    >
                                        <item.icon className="h-4 w-4" />
                                        {item.label}
                                    </Link>
                                ))}
                            </nav>
                            <div className="mt-3 flex items-center gap-2">
                                {themeOptions.map((opt) => (
                                    <button
                                        key={opt.value}
                                        onClick={() => updateAppearance(opt.value)}
                                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs transition-colors ${appearance === opt.value
                                            ? 'border-primary/40 bg-primary/10 text-primary'
                                            : 'border-border text-muted-foreground'
                                            }`}
                                    >
                                        <opt.icon className="h-3.5 w-3.5" />
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </header>

                {/* Breadcrumbs */}
                {breadcrumbs.length > 0 && (
                    <div className="border-b border-border bg-muted/30">
                        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 sm:px-6">
                            {breadcrumbs.map((crumb, index) => (
                                <React.Fragment key={index}>
                                    {crumb.href ? (
                                        <Link
                                            href={crumb.href}
                                            className="text-xs text-muted-foreground transition-colors hover:text-foreground"
                                        >
                                            {crumb.label}
                                        </Link>
                                    ) : (
                                        <span className="text-xs font-medium text-foreground">
                                            {crumb.label}
                                        </span>
                                    )}
                                    {index < breadcrumbs.length - 1 && (
                                        <ChevronLeft className="h-3 w-3 text-muted-foreground/50" />
                                    )}
                                </React.Fragment>
                            ))}
                        </div>
                    </div>
                )}

                {/* Main Content */}
                <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
                    {children}
                </main>

               {/* Footer */}
                <footer className="border-t border-border bg-card/30 py-6">
                    <div className="mx-auto max-w-7xl px-4 flex flex-col items-center justify-center text-center gap-2">
                        {/* اسم التطبيق والوصف */}
                        <p className="text-sm font-medium text-foreground/80">
                            هوس إيروف — تطبيق القراءات الكنسية القبطية الأرثوذكسية
                        </p>

                        {/* رقم الإصدار مع تنسيق بسيط */}
                        <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-muted-foreground opacity-60" dir="ltr">
                            <span>VERSION</span>
                            <span className="font-mono bg-muted px-1.5 py-0.5 rounded">
                                {appVersion}
                            </span>
                        </div>

                        {/* اختياري: إضافة جملة حقوق بسيطة أو سنة التطوير */}
                        <p className="text-[10px] text-muted-foreground/40 mt-1">
                            © {new Date().getFullYear()} جميع الحقوق محفوظة
                        </p>
                    </div>
                </footer>
            </div>
        </>
    );
}
