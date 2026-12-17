import { useAuthStore } from '@/stores/auth';
import { ApiError, withRefresh } from './client';
import type { ApiErrorBody } from './types';

/** Upload progress from 0 to 1. */
export type OnProgress = (fraction: number) => void;

/**
 * Sends a multipart upload with XMLHttpRequest, because fetch cannot report upload progress
 * (FRONTEND_PLAN 6). Same token and refresh rules as `request`.
 */
export function upload<T>(
  method: 'POST' | 'PUT',
  path: string,
  form: FormData,
  onProgress?: OnProgress,
): Promise<T> {
  return withRefresh(() => sendOnce<T>(method, path, form, onProgress));
}

function sendOnce<T>(
  method: string,
  path: string,
  form: FormData,
  onProgress?: OnProgress,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `/api${path}`);
    const token = useAuthStore.getState().accessToken;
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onerror = () =>
      reject(new ApiError(0, 'Upload failed. Check your connection and try again.'));
    xhr.onload = () => {
      let data: unknown = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        // not JSON: keep null and use the status text below
      }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(data as T);
      reject(new ApiError(xhr.status, (data as ApiErrorBody | null)?.message ?? xhr.statusText));
    };
    xhr.send(form);
  });
}

/** A FormData with one file under `file` (the field name every single-file upload uses). */
export function fileForm(file: File, fields: Record<string, string> = {}): FormData {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  form.append('file', file);
  return form;
}
