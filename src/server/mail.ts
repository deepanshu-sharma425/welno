// Sends email through Brevo, which is free for 300 a day. Without a key the app says that resets aren't available.
const key = process.env.BREVO_API_KEY;
/** An address that Brevo has verified as ours. */
const from = process.env.MAIL_FROM;
export const canMail = Boolean(key && from);

export async function sendResetLink(to: string, link: string) {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', signal: AbortSignal.timeout(10_000),
    headers: { 'api-key': key!, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Welno', email: from }, to: [{ email: to }], subject: 'Set a new Welno password',
      textContent: `Someone asked to change the password of your Welno account. To set a new one, open this link within an hour:\n\n${link}\n\nIf it wasn’t you, ignore this email. Your password stays as it is.`,
      htmlContent: `<p>Someone asked to change the password of your Welno account. To set a new one, open this link within an hour:</p><p><a href="${link}">Set a new password</a></p><p>If it wasn’t you, ignore this email. Your password stays as it is.</p>`,
    }),
  });
  if (!response.ok) console.error('Brevo returned', response.status);
}
