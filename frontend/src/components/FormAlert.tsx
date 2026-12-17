import { ApiError } from '@/api/client';

/** Shows a failed request's message(s) above a form; renders nothing when there is no error. */
export function FormAlert({ error }: { error: unknown }) {
  if (!error) return null;
  const messages =
    error instanceof ApiError ? error.messages : ['Something went wrong. Please try again.'];
  return (
    <div role="alert" className="rounded-md border border-danger/60 bg-danger/10 px-3 py-2 text-sm">
      {messages.length === 1 ? (
        messages[0]
      ) : (
        <ul className="list-disc pl-5">
          {messages.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
