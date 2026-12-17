/** Stand-in for screens that are built in F1; keeps routes and guards testable in F0. */
export function Placeholder({ title }: { title: string }) {
  return (
    <section>
      <h1 className="text-3xl">{title}</h1>
      <p className="mt-2 text-muted">This screen is built in iteration F1.</p>
    </section>
  );
}
