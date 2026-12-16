// Public URL of a stored image. Only images are served statically; audio goes through the stream endpoint.
export const imageUrl = (
  asset?: { storedPath: string } | null,
): string | null => (asset ? '/uploads/' + asset.storedPath : null);
