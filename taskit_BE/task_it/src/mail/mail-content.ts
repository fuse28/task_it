/** Helpers shared by every email the app sends (invitations, verification, password reset). */

/** A full link into the frontend, e.g. appUrl('/invite/abc'). Set APP_URL in production. */
export function appUrl(path: string): string {
  const base = (process.env.APP_URL || 'http://localhost:3000').replace(
    /\/$/,
    '',
  );
  return `${base}${path}`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** The HTML for a short email with one button. `intro` and `note` must already be escaped. */
export function buttonEmail({
  intro,
  button,
  url,
  note,
}: {
  intro: string;
  button: string;
  url: string;
  note: string;
}): string {
  return `<p>${intro}</p>
<p><a href="${url}" style="display:inline-block;padding:10px 18px;background:#111;color:#fff;border-radius:6px;text-decoration:none">${escapeHtml(button)}</a></p>
<p style="color:#666;font-size:13px">${note}<br/>If the button does not work, open: ${url}</p>`;
}
