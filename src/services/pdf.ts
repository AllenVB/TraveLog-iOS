import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { Memory } from '@/db/memories';
import { formatDay } from '@/lib/dates';
import { computeStats } from '@/lib/stats';
import { thumbnailDataUri } from './photos';

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Renders the travel journal (memories, not plans) to a PDF and opens the share sheet. */
export async function exportJournalPdf(memories: Memory[], ownerName: string): Promise<void> {
  const visited = memories.filter((m) => !m.isPlan).sort((a, b) => a.day.localeCompare(b.day));
  const stats = computeStats(memories);

  const cards: string[] = [];
  for (const m of visited) {
    const cover = m.photos[0] ? await thumbnailDataUri(m.photos[0]) : null;
    cards.push(`
      <article>
        ${cover ? `<img src="${cover}" />` : ''}
        <div class="meta">${escape(formatDay(m.day))} · ${escape([m.city, m.country].filter(Boolean).join(', '))}</div>
        <h2>${m.isFavorite ? '♥ ' : ''}${escape(m.title)}</h2>
        ${m.weather ? `<div class="weather">${escape(m.weather)}</div>` : ''}
        ${m.description ? `<p>${escape(m.description).replace(/\n/g, '<br/>')}</p>` : ''}
      </article>`);
  }

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8" />
    <style>
      body { font-family: -apple-system, Helvetica, sans-serif; color: #111; padding: 28px; }
      header { border-bottom: 3px solid #FF7A45; margin-bottom: 24px; padding-bottom: 12px; }
      header h1 { margin: 0; font-size: 30px; }
      header p { margin: 6px 0 0; color: #666; }
      article { page-break-inside: avoid; margin-bottom: 28px; }
      article img { width: 100%; max-height: 320px; object-fit: cover; border-radius: 14px; }
      .meta { color: #FF7A45; font-weight: 600; font-size: 12px; margin-top: 10px; text-transform: uppercase; }
      h2 { margin: 4px 0; font-size: 20px; }
      .weather { color: #666; font-size: 13px; }
      p { line-height: 1.5; font-size: 14px; }
    </style></head><body>
    <header>
      <h1>${escape(ownerName ? `${ownerName} — Gezi Günlüğü` : 'Gezi Günlüğüm')}</h1>
      <p>${stats.memoryCount} anı · ${stats.cityCount} şehir · ${stats.countryCount} ülke</p>
    </header>
    ${cards.join('') || '<p>Henüz anı yok.</p>'}
  </body></html>`;

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Gezi günlüğünü paylaş' });
  }
}
