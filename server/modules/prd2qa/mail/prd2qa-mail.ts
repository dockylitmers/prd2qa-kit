import { BRAND, escapeHtml } from '../host';
import type { Prd2qaRole } from '../prd2qa.constants';

/**
 * The board shows the service's name, never its own. Set
 * PRD2QA_SERVICE_NAME_KO and PRD2QA_SERVICE_NAME_EN in the server env.
 */
export const SERVICE_NAME = {
  ko: process.env.PRD2QA_SERVICE_NAME_KO?.trim() || '서비스',
  en: process.env.PRD2QA_SERVICE_NAME_EN?.trim() || 'Service',
} as const;

const ROLE_NAMES: Record<Prd2qaRole, { ko: string; en: string }> = {
  admin: { ko: '관리자', en: 'admin' },
  dev: { ko: '개발자', en: 'developer' },
  client: { ko: '검수자', en: 'reviewer' },
};

export type BoardMail = { subject: string; html: string };

function text(value: string, muted = false): string {
  return `<p style="margin:0 0 12px;font-family:${BRAND.font};font-size:${muted ? 13 : 15}px;line-height:1.7;color:${muted ? BRAND.muted : BRAND.body}">${escapeHtml(value)}</p>`;
}

function linkButton(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 8px">
  <tr><td align="center" bgcolor="${BRAND.ink}" style="border-radius:10px">
    <a href="${escapeHtml(href)}" target="_blank" style="display:inline-block;padding:12px 24px;font-family:${BRAND.font};font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:10px">${escapeHtml(label)}</a>
  </td></tr>
</table>`;
}

function layout(heading: string, content: string): string {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.cloud}">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${BRAND.cloud}">
  <tr><td align="center" style="padding:24px 12px">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:520px">
      <tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:16px;padding:28px 24px">
        <h1 style="margin:0 0 16px;font-family:${BRAND.font};font-size:20px;line-height:1.4;color:${BRAND.ink}">${escapeHtml(heading)}</h1>
        ${content}
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

/** The sign-in code, in Korean then English; it names nothing else. */
export function renderLoginCodeMail(data: {
  code: string;
  expiresInMinutes: number;
}): BoardMail {
  const heading = `${SERVICE_NAME.ko} 검수 보드 로그인 코드 · Sign-in code`;
  const codeBox = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:8px 0 20px">
  <tr><td align="center" bgcolor="${BRAND.cloud}" style="background:${BRAND.cloud};border-radius:12px;padding:20px">
    <span style="font-family:Menlo, Consolas, monospace;font-size:32px;font-weight:bold;letter-spacing:8px;color:${BRAND.ink}">${escapeHtml(data.code)}</span>
  </td></tr>
</table>`;

  return {
    subject: `[${SERVICE_NAME.ko}] 검수 보드 로그인 코드 ${data.code} · Sign-in code`,
    html: layout(
      heading,
      [
        text('아래 코드를 로그인 화면에 입력해 주세요.'),
        text('Enter this code on the sign-in screen.'),
        codeBox,
        text(
          `코드는 ${data.expiresInMinutes}분 동안 한 번만 쓸 수 있어요. 직접 요청하지 않았다면 이 메일을 무시해 주세요.`,
          true,
        ),
        text(
          `The code works once, for ${data.expiresInMinutes} minutes. If you did not ask for it, ignore this mail.`,
          true,
        ),
      ].join('\n'),
    ),
  };
}

/** Tells an invited person where the board is and how to sign in. */
export function renderInviteMail(data: {
  name: string;
  role: Prd2qaRole;
  inviterName: string;
  loginUrl: string;
}): BoardMail {
  const role = ROLE_NAMES[data.role];
  const heading = `${SERVICE_NAME.ko} 검수 보드 초대 · You are invited`;

  return {
    subject: `[${SERVICE_NAME.ko}] 검수 보드에 초대되었어요 · Review board invitation`,
    html: layout(
      heading,
      [
        text(
          `${data.name} 님, ${data.inviterName} 님이 ${SERVICE_NAME.ko} 검수 보드에 ${role.ko}(으)로 초대했어요. 이 메일 주소를 입력하면 로그인 코드가 메일로 와요.`,
        ),
        text(
          `${data.name}, ${data.inviterName} invited you to the ${SERVICE_NAME.en} review board as a ${role.en}. Enter this email address to get a sign-in code by mail.`,
        ),
        linkButton(data.loginUrl, '검수 보드 열기 · Open the board'),
        text(data.loginUrl, true),
      ].join('\n'),
    ),
  };
}
