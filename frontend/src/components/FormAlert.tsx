import { CircleAlert } from 'lucide-react';
import { ApiError } from '@/api/client';
import { Alert, AlertDescription } from '@/components/ui/alert';

/** Shows a failed request's message(s) above a form; renders nothing when there is no error. */
export function FormAlert({ error }: { error: unknown }) {
  if (!error) return null;
  const messages =
    error instanceof ApiError ? error.messages : ['Something went wrong. Please try again.'];
  return (
    // shadcn's Alert has role="alert", so screen readers read the message at once.
    <Alert variant="destructive" className="animate-in fade-in-0 slide-in-from-top-1">
      <CircleAlert />
      <AlertDescription>
        {messages.length === 1 ? (
          messages[0]
        ) : (
          <ul className="list-disc pl-5">
            {messages.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
      </AlertDescription>
    </Alert>
  );
}
