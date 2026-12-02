function escapeXml(str: string): string {
  return str.replace(/[<>&'"]/g, (ch) => {
    switch (ch) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case "'": return '&apos;';
      case '"': return '&quot;';
      default: return ch;
    }
  });
}

function initialsFrom(name: string): string {
  const parts = name
    .replace(/^(Dr|Prof|Mr|Ms|Mrs)\.?\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Generates an inline SVG portrait avatar data URI (zero external requests, works offline in PWA & mobile).
 */
export function generateAvatarDataUri(name: string, accentHex = '#4f46e5', variant = 0): string {
  const initials = escapeXml(initialsFrom(name));
  const bgPairs: Array<[string, string]> = [
    [accentHex, '#0f172a'],
    ['#6366f1', '#0d9488'],
    ['#0284c7', '#4338ca'],
    ['#059669', '#0f766e'],
    ['#d97706', '#be185d'],
    ['#7c3aed', '#2563eb'],
  ];
  const [c1, c2] = bgPairs[Math.abs(variant) % bgPairs.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${escapeXml(c1)}"/>
        <stop offset="100%" stop-color="${escapeXml(c2)}"/>
      </linearGradient>
    </defs>
    <rect width="80" height="80" rx="40" fill="url(#g)"/>
    <circle cx="40" cy="30" r="14" fill="#ffffff" fill-opacity="0.22"/>
    <path d="M16 70c4-14 14-20 24-20s20 6 24 20" fill="#ffffff" fill-opacity="0.22"/>
    <text x="40" y="47" text-anchor="middle" fill="#ffffff" font-family="system-ui,-apple-system,sans-serif" font-size="25" font-weight="800">${initials}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const AVATAR_PRESETS: Array<{ id: string; label: string; url: string }> = [
  { id: 'indigo', label: 'Indigo Studio', url: generateAvatarDataUri('Alex Rivera', '#4f46e5', 0) },
  { id: 'teal', label: 'Teal Educator', url: generateAvatarDataUri('Alex Rivera', '#0d9488', 3) },
  { id: 'sky', label: 'Sky Researcher', url: generateAvatarDataUri('Alex Rivera', '#0284c7', 2) },
  { id: 'amber', label: 'Amber Mentor', url: generateAvatarDataUri('Alex Rivera', '#d97706', 4) },
  { id: 'violet', label: 'Violet Reviewer', url: generateAvatarDataUri('Alex Rivera', '#7c3aed', 5) },
];
