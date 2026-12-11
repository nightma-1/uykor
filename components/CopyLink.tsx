'use client';

import { useState } from 'react';

/** Havolani nusxalash va Telegram orqali yuborish. */
export default function CopyLink({ url, copyLabel, copiedLabel, shareLabel, shareText }: { url: string; copyLabel: string; copiedLabel: string; shareLabel: string; shareText: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      <input className="input" readOnly value={url} onFocus={(e) => e.currentTarget.select()} style={{ flex: '1 1 320px', fontSize: 13 }} aria-label={copyLabel} />
      <button type="button" className="btn small" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { /* matn tanlanadigan bo'lib qoladi */ } }}>
        {copied ? copiedLabel : copyLabel}
      </button>
      <a className="btn ghost small" href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener">{shareLabel}</a>
    </div>
  );
}
