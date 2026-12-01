export default function PaymentShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-lg px-5 py-16 sm:py-20">
      <h1 className="font-serif text-3xl leading-tight text-brand-primary">{title}</h1>
      <div className="mt-5 space-y-4 text-[15.5px] leading-relaxed text-brand-ink">{children}</div>
    </main>
  );
}
