import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <section>
      <h1 className="text-3xl">Nothing on this side of the tape</h1>
      <p className="mt-2 text-muted-foreground">The page does not exist.</p>
      <Link to="/" className="mt-4 inline-block underline">
        Go home
      </Link>
    </section>
  );
}
