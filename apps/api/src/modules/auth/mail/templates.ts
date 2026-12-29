import type { Locale } from "@naji/schemas";

import type { MailMessage } from "../../../shared/mail/mail.js";

type Email = Pick<MailMessage, "subject" | "html" | "text">;

type Copy = {
  subject: string;
  title: string;
  message: string;
  action: string;
  expiry?: string;
};

type Texts = {
  fallback: string;
  forgot: string;
  ignore: string;
  verification: Copy;
  reset: Copy;
  existingAccount: Copy;
  accountDeletion: Copy;
};

const BRAND = "Naji";
const ACCENT = "#a3e635";
const TEXT = "#09090b";
const MUTED_TEXT = "#52525b";
const FOOTER_TEXT = "#71717a";
const DIVIDER = "#e4e4e7";
const WIDTH = 440;

const TEXTS: Record<Locale, Texts> = {
  "pt-BR": {
    fallback: "O botão não funciona? Copie este link:",
    forgot: "Esqueceu a senha?",
    ignore: "Se não foi você, ignore este e-mail.",
    verification: {
      subject: "Confirme seu e-mail no Naji",
      title: "Confirme seu e-mail",
      message: "Falta só isso para ativar sua conta no Naji.",
      action: "Confirmar e-mail",
      expiry: "O link expira em 24 horas.",
    },
    reset: {
      subject: "Redefina sua senha do Naji",
      title: "Redefina sua senha",
      message: "Crie uma nova senha para sua conta no Naji.",
      action: "Redefinir senha",
      expiry: "O link expira em 1 hora e só funciona uma vez.",
    },
    existingAccount: {
      subject: "Alguém tentou criar uma conta com seu e-mail",
      title: "Você já tem uma conta",
      message: "Alguém tentou se cadastrar no Naji com este e-mail.",
      action: "Entrar",
    },
    accountDeletion: {
      subject: "Confirme a exclusão da sua conta do Naji",
      title: "Excluir sua conta",
      message: "Você pediu para excluir sua conta do Naji. Nada é excluído até você confirmar na próxima página.",
      action: "Revisar exclusão",
      expiry: "O link expira em 1 hora e só funciona uma vez.",
    },
  },
  "en-US": {
    fallback: "Button not working? Copy this link:",
    forgot: "Forgot your password?",
    ignore: "If this wasn't you, ignore this email.",
    verification: {
      subject: "Confirm your email on Naji",
      title: "Confirm your email",
      message: "One step left to activate your Naji account.",
      action: "Confirm email",
      expiry: "The link expires in 24 hours.",
    },
    reset: {
      subject: "Reset your Naji password",
      title: "Reset your password",
      message: "Set a new password for your Naji account.",
      action: "Reset password",
      expiry: "The link expires in 1 hour and works once.",
    },
    existingAccount: {
      subject: "Someone tried to sign up with your email",
      title: "You already have an account",
      message: "Someone tried to sign up for Naji with this email.",
      action: "Log in",
    },
    accountDeletion: {
      subject: "Confirm the deletion of your Naji account",
      title: "Delete your account",
      message: "You asked to delete your Naji account. Nothing is deleted until you confirm on the next page.",
      action: "Review deletion",
      expiry: "The link expires in 1 hour and works once.",
    },
  },
};

export function verificationEmail(locale: Locale, url: string): Email {
  return render(locale, TEXTS[locale].verification, url);
}

export function resetPasswordEmail(locale: Locale, url: string): Email {
  return render(locale, TEXTS[locale].reset, url);
}

export function existingAccountEmail(locale: Locale, signInUrl: string, forgotPasswordUrl: string): Email {
  return render(locale, TEXTS[locale].existingAccount, signInUrl, {
    label: TEXTS[locale].forgot,
    url: forgotPasswordUrl,
  });
}

export function accountDeletionEmail(locale: Locale, url: string): Email {
  return render(locale, TEXTS[locale].accountDeletion, url);
}

function render(locale: Locale, copy: Copy, url: string, link?: { label: string; url: string }): Email {
  const { subject, title, message, action, expiry } = copy;
  const { fallback, ignore } = TEXTS[locale];

  const textParts = [
    title,
    message,
    url,
    ...(link ? [`${link.label} ${link.url}`] : []),
    ...(expiry ? [expiry] : []),
    ignore,
  ];

  const footer = `border-top:1px solid ${DIVIDER};padding-top:24px;font-size:12px;color:${FOOTER_TEXT}`;
  const rows = [
    row(BRAND, "padding-bottom:32px;font-size:18px;font-weight:700"),
    row(escapeHtml(title), "padding-bottom:8px;font-size:22px;font-weight:600"),
    row(escapeHtml(message), `padding-bottom:24px;color:${MUTED_TEXT}`),
    row(button(action, url), "padding-bottom:16px"),
    ...(link ? [row(anchor(link.url, link.label, MUTED_TEXT), "padding-bottom:16px;font-size:14px")] : []),
    ...(expiry ? [row(escapeHtml(expiry), `padding-bottom:16px;font-size:14px;color:${MUTED_TEXT}`)] : []),
    ...(link
      ? []
      : [row(`${escapeHtml(fallback)}<br>${anchor(url, url, FOOTER_TEXT)}`, `${footer};padding-bottom:16px`)]),
    row(escapeHtml(ignore), link ? footer : `font-size:12px;color:${FOOTER_TEXT}`),
  ];
  const content = table(rows.join(""), `width="${WIDTH}" style="width:100%;max-width:${WIDTH}px"`);

  return {
    subject,
    text: textParts.join("\n\n"),
    html: `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#ffffff;color:${TEXT};font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;font-size:16px;line-height:1.5">${table(row(content, "padding:40px 24px"), 'width="100%"')}</body></html>`,
  };
}

function table(rows: string, attributes: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" ${attributes}>${rows}</table>`;
}

function row(content: string, style: string): string {
  return `<tr><td align="center" style="${style}">${content}</td></tr>`;
}

function button(label: string, url: string): string {
  const link = `<a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 24px;color:${TEXT};font-weight:600;text-decoration:none">${escapeHtml(label)}</a>`;

  return table(`<tr><td bgcolor="${ACCENT}" style="border-radius:6px;mso-padding-alt:12px 24px">${link}</td></tr>`, "");
}

function anchor(url: string, label: string, color: string): string {
  return `<a href="${escapeHtml(url)}" style="color:${color};word-break:break-all">${escapeHtml(label)}</a>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
