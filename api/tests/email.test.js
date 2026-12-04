import { describe, expect, it, vi } from 'vitest';
import { EmailService } from '../src/email/EmailService.js';
import { appLink, passwordResetEmail } from '../src/email/templates.js';

describe('EmailService', () => {
  it('sends the email with the configured sender', async () => {
    const transport = { sendMail: vi.fn(async () => ({ messageId: '1' })) };
    const service = new EmailService({ transport, from: 'Expéditeur <no-reply@exemple.test>' });

    const sent = await service.send({ to: 'membre@exemple.fr', subject: 'Sujet', text: 'Texte', html: '<p>Texte</p>' });

    expect(sent).toBe(true);
    expect(transport.sendMail).toHaveBeenCalledWith({
      from: 'Expéditeur <no-reply@exemple.test>',
      to: 'membre@exemple.fr',
      subject: 'Sujet',
      text: 'Texte',
      html: '<p>Texte</p>',
    });
  });

  it('reports a failure without throwing, and logs it without the recipient', async () => {
    const error = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:1025'), { code: 'ECONNECTION' });
    const logger = { error: vi.fn() };
    const service = new EmailService({ transport: { sendMail: vi.fn().mockRejectedValue(error) }, from: 'x', logger });

    const sent = await service.send({ to: 'membre@exemple.fr', subject: 'Sujet', text: 'secret', html: 'secret' });

    expect(sent).toBe(false);
    expect(logger.error).toHaveBeenCalledOnce();
    const logged = logger.error.mock.calls[0].join(' ');
    expect(logged).toContain('ECONNECTION');
    expect(logged).not.toContain('membre@exemple.fr');
    expect(logged).not.toContain('secret');
  });
});

describe('appLink', () => {
  it('builds the link from the configured origin', () => {
    expect(appLink('https://croquettes.example', '/nouveau-mot-de-passe#jeton=abc')).toBe(
      'https://croquettes.example/nouveau-mot-de-passe#jeton=abc',
    );
  });

  it.each(['https://autre.example/page', '//autre.example/page', 'page'])(
    'refuses a path that is not internal: %s',
    (path) => {
      expect(() => appLink('https://croquettes.example', path)).toThrow(/Invalid application path/);
    },
  );
});

describe('passwordResetEmail', () => {
  const link = 'https://croquettes.example/nouveau-mot-de-passe#jeton=abc&x=<script>';
  const email = passwordResetEmail({ link, validityMinutes: 60 });

  it('is written in French, with the link and its validity', () => {
    expect(email.subject).toBe('Réinitialisation de votre mot de passe');
    expect(email.text).toContain(link);
    expect(email.text).toContain('valable 1 heure');
    expect(email.text).toMatch(/ignorez ce message/);
  });

  it('escapes the link in the HTML version and loads no external resource', () => {
    expect(email.html).toContain('jeton=abc&amp;x=&lt;script&gt;');
    expect(email.html).not.toContain('<script>');
    expect(email.html).not.toMatch(/<img|<link|@import|src=/);
    expect(email.html).toMatch(/^<!DOCTYPE html>/);
  });
});
