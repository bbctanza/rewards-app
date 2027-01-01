export function getMemberPhotoType(base64: string): { mime: string; extension: string } | null {
  const prefix = atob(base64.slice(0, 16));
  if (prefix.startsWith('\xFF\xD8\xFF')) return { mime: 'image/jpeg', extension: 'jpg' };
  if (prefix.startsWith('\x89PNG')) return { mime: 'image/png', extension: 'png' };
  if (prefix.startsWith('GIF8')) return { mime: 'image/gif', extension: 'gif' };
  if (prefix.startsWith('RIFF') && prefix.slice(8) === 'WEBP') return { mime: 'image/webp', extension: 'webp' };
  return null;
}
