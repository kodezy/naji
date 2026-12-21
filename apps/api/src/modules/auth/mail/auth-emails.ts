import type { EmailLocale } from "@naji/schemas";

import type { MailMessage } from "../../../shared/mail/mail.js";

type Email = Pick<MailMessage, "subject" | "html" | "text">;

type Copy = {
  subject: string;
  message: string;
  action: string;
  notes: string;
};

type Texts = {
  fallback: string;
  forgot: string;
  verification: Copy;
  reset: Copy;
  existingAccount: Copy;
};

const ACCENT = "#a3e635";
const ACCENT_TEXT = "#09090b";
const MUTED_TEXT = "#52525b";

const TEXTS: Record<EmailLocale, Texts> = {
  "pt-BR": {
    fallback: "Ou abra este link:",
    forgot: "Esqueceu a senha?",
    verification: {
      subject: "Confirme seu e-mail no Naji",
      message: "Confirme seu e-mail para ativar a conta.",
      action: "Confirmar e-mail",
      notes: "Expira em 24 horas. Se não foi você, ignore este e-mail.",
    },
    reset: {
      subject: "Redefina sua senha do Naji",
      message: "Use o botão para criar uma nova senha.",
      action: "Redefinir senha",
      notes: "Expira em 1 hora e só funciona uma vez. Se não foi você, ignore este e-mail.",
    },
    existingAccount: {
      subject: "Alguém tentou criar uma conta com seu e-mail",
      message: "Este e-mail já tem uma conta no Naji.",
      action: "Entrar",
      notes: "Se não foi você, ignore este e-mail.",
    },
  },
  "en-US": {
    fallback: "Or open this link:",
    forgot: "Forgot your password?",
    verification: {
      subject: "Confirm your email on Naji",
      message: "Confirm your email to activate your account.",
      action: "Confirm email",
      notes: "Expires in 24 hours. If this wasn't you, ignore this email.",
    },
    reset: {
      subject: "Reset your Naji password",
      message: "Use the button to set a new password.",
      action: "Reset password",
      notes: "Expires in 1 hour and works once. If this wasn't you, ignore this email.",
    },
    existingAccount: {
      subject: "Someone tried to sign up with your email",
      message: "This email already has a Naji account.",
      action: "Sign in",
      notes: "If this wasn't you, ignore this email.",
    },
  },
};

export function verificationEmail(locale: EmailLocale, url: string): Email {
  return render(locale, TEXTS[locale].verification, url);
}

export function resetPasswordEmail(locale: EmailLocale, url: string): Email {
  return render(locale, TEXTS[locale].reset, url);
}

export function existingAccountEmail(locale: EmailLocale, signInUrl: string, forgotPasswordUrl: string): Email {
  return render(locale, TEXTS[locale].existingAccount, signInUrl, {
    label: TEXTS[locale].forgot,
    url: forgotPasswordUrl,
  });
}

function render(locale: EmailLocale, copy: Copy, url: string, link?: { label: string; url: string }): Email {
  const { subject, message, action, notes } = copy;
  const { fallback } = TEXTS[locale];
  const textParts = [message, url, ...(link ? [`${link.label} ${link.url}`] : []), notes];
  const htmlParts = [
    paragraph(escapeHtml(message)),
    paragraph(button(action, url)),
    link
      ? paragraph(`${escapeHtml(link.label)} ${anchor(link.url)}`, MUTED_TEXT)
      : paragraph(`${escapeHtml(fallback)}<br>${anchor(url)}`, MUTED_TEXT),
    paragraph(escapeHtml(notes), MUTED_TEXT),
  ];

  return {
    subject,
    text: textParts.join("\n\n"),
    html: `<!doctype html><html lang="${locale}"><body style="margin:0;padding:24px;background:#ffffff;color:${ACCENT_TEXT};font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;font-size:16px;line-height:1.5"><div style="max-width:480px;margin:0 auto">${htmlParts.join("")}</div></body></html>`,
  };
}

function paragraph(content: string, color?: string): string {
  const style = color ? `margin:0 0 20px;font-size:14px;color:${color}` : "margin:0 0 20px";

  return `<p style="${style}">${content}</p>`;
}

function button(label: string, url: string): string {
  return `<a href="${escapeHtml(url)}" style="display:inline-block;padding:10px 20px;border-radius:6px;background:${ACCENT};color:${ACCENT_TEXT};font-weight:600;text-decoration:none">${escapeHtml(label)}</a>`;
}

function anchor(url: string): string {
  return `<a href="${escapeHtml(url)}" style="color:${MUTED_TEXT};word-break:break-all">${escapeHtml(url)}</a>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
