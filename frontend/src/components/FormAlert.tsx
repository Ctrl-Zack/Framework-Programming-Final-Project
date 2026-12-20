import { CircleAlert } from 'lucide-react';
import { ApiError } from '@/api/client';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function FormAlert({ error }: { error: unknown }) {
  if (!error) return null;
  const messages =
    error instanceof ApiError ? error.messages : ['Something went wrong. Please try again.'];
  return (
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
