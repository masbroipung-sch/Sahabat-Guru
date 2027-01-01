export function getDefaultSchoolCrestSvgDataUrl(shortLabel = 'SD NEGERI'): string {
  const cleanLabel = shortLabel.trim().slice(0, 26).toUpperCase() || 'SD NEGERI';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <defs>
    <linearGradient id="crestBorder" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#D94B43"/>
      <stop offset="100%" stop-color="#B7322B"/>
    </linearGradient>
    <linearGradient id="crestFill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFDF8"/>
      <stop offset="100%" stop-color="#F5EFE0"/>
    </linearGradient>
  </defs>
  <!-- Pentagonal lotus crest outline -->
  <path d="M120 12 C139 34, 178 44, 212 68 C218 118, 204 168, 170 202 C152 218, 134 226, 120 228 C106 226, 88 218, 70 202 C36 168, 22 118, 28 68 C62 44, 101 34, 120 12 Z" fill="url(#crestFill)" stroke="url(#crestBorder)" stroke-width="10" stroke-linejoin="round"/>
  <path d="M120 24 C137 44, 171 53, 200 74 C205 117, 193 161, 162 192 C146 206, 131 213, 120 215 C109 213, 94 206, 78 192 C47 161, 35 117, 40 74 C69 53, 103 44, 120 24 Z" fill="none" stroke="#C59B38" stroke-width="2.5"/>
  <!-- Top ornament & book ribbon -->
  <path d="M98 46 Q120 35 142 46 Q130 62 120 62 Q110 62 98 46 Z" fill="#D94B43" opacity="0.88"/>
  <!-- Inner circular wreath -->
  <circle cx="120" cy="110" r="56" fill="#FFFFFF" stroke="#0F7682" stroke-width="2.4"/>
  <!-- Left rice stalks -->
  <path d="M112 156 C86 150, 72 130, 74 96" fill="none" stroke="#C89B2B" stroke-width="2.5" stroke-linecap="round"/>
  <ellipse cx="75" cy="96" rx="4" ry="7" transform="rotate(-25 75 96)" fill="#D8AB39"/>
  <ellipse cx="73" cy="110" rx="4" ry="7" transform="rotate(-35 73 110)" fill="#D8AB39"/>
  <ellipse cx="76" cy="124" rx="4" ry="7" transform="rotate(-45 76 124)" fill="#D8AB39"/>
  <ellipse cx="83" cy="137" rx="4" ry="7" transform="rotate(-55 83 137)" fill="#D8AB39"/>
  <!-- Right cotton blossoms -->
  <path d="M128 156 C154 150, 168 130, 166 96" fill="none" stroke="#2D8659" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="165" cy="96" r="5.5" fill="#E6F4EC" stroke="#2D8659" stroke-width="1.8"/>
  <circle cx="167" cy="110" r="5.5" fill="#E6F4EC" stroke="#2D8659" stroke-width="1.8"/>
  <circle cx="163" cy="124" r="5.5" fill="#E6F4EC" stroke="#2D8659" stroke-width="1.8"/>
  <circle cx="156" cy="137" r="5.5" fill="#E6F4EC" stroke="#2D8659" stroke-width="1.8"/>
  <!-- Student figures (left & right) -->
  <circle cx="105" cy="96" r="10.5" fill="#FFE0C2" stroke="#1E3A44" stroke-width="1.8"/>
  <path d="M93 134 C93 116, 117 116, 117 134 Z" fill="#FFFFFF" stroke="#1E3A44" stroke-width="1.8"/>
  <polygon points="103,119 107,119 106,133 104,133" fill="#C93B34"/>
  <circle cx="136" cy="98" r="10" fill="#FFE0C2" stroke="#1E3A44" stroke-width="1.8"/>
  <path d="M124 134 C124 117, 148 117, 148 134 Z" fill="#FFFFFF" stroke="#1E3A44" stroke-width="1.8"/>
  <polygon points="134,120 138,120 137,133 135,133" fill="#C93B34"/>
  <!-- School label -->
  <text x="120" y="180" text-anchor="middle" font-family="sans-serif" font-size="11.5" font-weight="800" fill="#1E3A44" letter-spacing="0.4">${cleanLabel.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>
  <text x="120" y="196" text-anchor="middle" font-family="sans-serif" font-size="9.5" font-weight="700" fill="#0F7682">SEKOLAH DASAR</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export async function resolveImageDataUrlForPdf(
  rawUrl: string
): Promise<{ dataUrl: string; format: 'PNG' | 'JPEG' } | null> {
  if (!rawUrl || !rawUrl.trim()) return null;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('data:image/jpeg') || trimmed.startsWith('data:image/jpg')) {
    return { dataUrl: trimmed, format: 'JPEG' };
  }
  if (trimmed.startsWith('data:image/png')) {
    return { dataUrl: trimmed, format: 'PNG' };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = Math.max(120, Math.min(480, img.naturalWidth || 240));
        const h = Math.max(120, Math.min(480, img.naturalHeight || 240));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve({ dataUrl: canvas.toDataURL('image/png'), format: 'PNG' });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = trimmed;
  });
}
