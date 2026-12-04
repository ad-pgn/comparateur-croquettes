/**
 * Email templates, in French (language of the interface): a plain text version and a simple HTML version,
 * without image, font or style sheet loaded from the Internet (blocked by many mail clients, and a way to
 * track who opens the email). The colours repeat the design tokens: CSS custom properties do not work in emails.
 */

const APP_NAME = 'comparateur-croquettes';

/**
 * Builds an absolute link to a page of the web application, from the configured origin (`APP_ORIGIN`).
 * Never from a header of the request (`Host`, `Origin`): an attacker could send a reset email whose link
 * points to their own site (host header injection).
 *
 * @param {string} appOrigin e.g. `https://example.com`
 * @param {string} path Path of the page, starting with `/`, possibly with a query string or a fragment.
 * @returns {string}
 */
export function appLink(appOrigin, path) {
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error(`Invalid application path: ${path}`);
  }
  return new URL(path, appOrigin).href;
}

/**
 * Escapes a text inserted in HTML.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Wraps the body of an email in a minimal HTML document.
 *
 * @param {string} title
 * @param {string} body HTML already escaped.
 * @returns {string}
 */
function layout(title, body) {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:24px;background:#fafaf7;color:#1f2a2e;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;font-size:16px;line-height:1.5;">
<div style="max-width:560px;margin:0 auto;padding:24px;background:#ffffff;border:1px solid #d9ddd8;border-radius:12px;">
<p style="margin:0 0 16px;font-weight:600;">comparateur-<span style="color:#2f6b5a;">croquettes</span></p>
${body}
</div>
</body>
</html>`;
}

/**
 * Email with the password reset link (US-25, RG-22).
 *
 * @param {object} params
 * @param {string} params.link Absolute link to the new password page, built with `appLink`.
 * @param {number} params.validityMinutes Lifetime of the link.
 * @returns {{ subject: string, text: string, html: string }}
 */
export function passwordResetEmail({ link, validityMinutes }) {
  const subject = 'Réinitialisation de votre mot de passe';
  const validity =
    validityMinutes % 60 === 0
      ? `${validityMinutes / 60} heure${validityMinutes > 60 ? 's' : ''}`
      : `${validityMinutes} minutes`;

  const text = `Bonjour,

Vous avez demandé à réinitialiser le mot de passe de votre compte ${APP_NAME}.

Pour choisir un nouveau mot de passe, ouvrez ce lien (valable ${validity}, utilisable une seule fois) :
${link}

Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe reste inchangé.

L'équipe ${APP_NAME}`;

  const html = layout(
    subject,
    `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.3;">${escapeHtml(subject)}</h1>
<p style="margin:0 0 16px;">Vous avez demandé à réinitialiser le mot de passe de votre compte ${APP_NAME}.</p>
<p style="margin:0 0 24px;"><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 24px;background:#2f6b5a;color:#ffffff;border-radius:6px;font-weight:600;text-decoration:none;">Choisir un nouveau mot de passe</a></p>
<p style="margin:0 0 16px;">Ce lien est valable ${escapeHtml(validity)} et ne peut servir qu’une seule fois. S’il ne s’ouvre pas, copiez cette adresse dans votre navigateur :<br><span style="word-break:break-all;color:#55626a;">${escapeHtml(link)}</span></p>
<p style="margin:0;">Si vous n’êtes pas à l’origine de cette demande, ignorez ce message : votre mot de passe reste inchangé.</p>`,
  );

  return { subject, text, html };
}
