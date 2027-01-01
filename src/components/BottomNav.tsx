const ICONS = {
  Ear: 'M7 9a5 5 0 0 1 10 0c0 3-3 3.5-3 6a3 3 0 0 1-5.5 1.6M9.5 9a2.5 2.5 0 0 1 5 0',
  Phrase: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  Aalap: 'M2 13c3 0 3-7 6-7s3 12 6 12 3-8 5-8 1 2 3 2',
  Flight: 'M4 13c4 0 5-6 10-6a5 5 0 0 1 5 5c0 4-4 6-8 6-3 0-6-2-7-5M19 11l3 1-3 2M8 11c2 0 4 1 5 3',
};
export type Tab = keyof typeof ICONS;

export function BottomNav({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  return (
    <nav className="grid shrink-0 grid-cols-4 bg-surface pb-[env(safe-area-inset-bottom)]">
      {(Object.keys(ICONS) as Tab[]).map((name) => (
        <button key={name} type="button" onClick={() => onTab(name)} aria-current={tab === name ? 'page' : undefined}
          className={`flex flex-col items-center gap-1 py-2 text-xs ${tab === name ? 'text-saffron' : 'text-muted'}`}>
          <svg viewBox="0 0 24 24" className="size-6 fill-none stroke-current stroke-[1.8]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
          {name}
        </button>
      ))}
    </nav>
  );
}
