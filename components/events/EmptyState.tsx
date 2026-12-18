export function EmptyState({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center py-8 text-center md:py-16">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/yard-avatar.png" alt="" className="bob h-[72px] w-[72px] md:h-24 md:w-24" />
      <h2 className="t-h2 mt-4 md:mt-6">{title}</h2>
      <p className="mt-2 max-w-md text-[16px] leading-[26px] text-muted">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
