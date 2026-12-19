export default function AppLogoIcon({ className }: { className?: string }) {
    return (
        <img
            src={`${import.meta.env.BASE_URL}icon.png`}
            alt="هوس إيروف"
            className={className}
            style={{ objectFit: 'contain' }}
            draggable={false}
        />
    );
}
