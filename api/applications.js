import nodemailer from "nodemailer";

const FIELD_RULES = {
  fullName: { column: "full_name", required: true, max: 200 },
  email: { column: "email", required: true, max: 320 },
  linkedIn: { column: "linkedin_url", max: 500 },
  portfolio: { column: "portfolio_url", max: 500 },
  college: { column: "college", required: true, max: 300 },
  degree: { column: "degree", required: true, max: 300 },
  gradDate: { column: "graduation_date", required: true, max: 100 },
  gpa: { column: "gpa", max: 50 },
  advancedCoursework: { column: "advanced_coursework", max: 1000 },
  source: { column: "source", required: true, max: 100 },
  whyYb: { column: "why_yb", required: true, min: 50, max: 10000 },
  initiative: { column: "initiative", required: true, min: 50, max: 10000 },
  rapidLearning: { column: "rapid_learning", required: true, min: 50, max: 10000 },
  aiUse: { column: "ai_use", required: true, min: 50, max: 10000 },
  problemSpace: { column: "problem_space", required: true, min: 50, max: 10000 },
  anythingElse: { column: "anything_else", max: 10000 }
};

const ALLOWED_SOURCES = new Set(["linkedin", "friend", "search", "social", "other"]);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_NOTIFICATION_EMAIL = "info@ybventurefoundry.com";
const DEFAULT_NOTIFICATION_FROM_NAME = "YB Venture Foundry";
const RESEND_EMAIL_ENDPOINT = "https://api.resend.com/emails";

function parseBody(body) {
  if (typeof body === "string") return JSON.parse(body);
  if (body && typeof body === "object") return body;
  return {};
}

function validateApplication(body) {
  const record = {};
  const errors = [];

  for (const [field, rule] of Object.entries(FIELD_RULES)) {
    const value = typeof body[field] === "string" ? body[field].trim() : "";

    if (rule.required && !value) errors.push(`${field} is required`);
    if (value && rule.min && value.length < rule.min) errors.push(`${field} is too short`);
    if (value.length > rule.max) errors.push(`${field} is too long`);

    record[rule.column] = value || null;
  }

  if (record.email && !EMAIL_PATTERN.test(record.email)) errors.push("email is invalid");
  if (record.source && !ALLOWED_SOURCES.has(record.source)) errors.push("source is invalid");

  for (const column of ["linkedin_url", "portfolio_url"]) {
    if (!record[column]) continue;
    try {
      const url = new URL(record[column]);
      if (!new Set(["http:", "https:"]).has(url.protocol)) throw new Error("invalid protocol");
    } catch {
      errors.push(`${column} is invalid`);
    }
  }

  return { record, errors };
}

function fieldValue(value) {
  return value || "Not provided";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildApplicationNotification(record, options = {}) {
  const to = options.to || process.env.APPLICATION_NOTIFICATION_EMAIL || DEFAULT_NOTIFICATION_EMAIL;
  const smtpUser = options.smtpUser || process.env.SMTP_USER;
  const from = options.from || process.env.APPLICATION_NOTIFICATION_FROM || `${DEFAULT_NOTIFICATION_FROM_NAME} <${smtpUser || DEFAULT_NOTIFICATION_EMAIL}>`;
  const rows = [
    ["Name", record.full_name],
    ["Email", record.email],
    ["LinkedIn", record.linkedin_url],
    ["Portfolio", record.portfolio_url],
    ["College", record.college],
    ["Degree", record.degree],
    ["Graduation Date", record.graduation_date],
    ["GPA", record.gpa],
    ["Advanced Coursework", record.advanced_coursework],
    ["Source", record.source],
    ["Why YB?", record.why_yb],
    ["Initiative", record.initiative],
    ["Learning Fast", record.rapid_learning],
    ["AI & You", record.ai_use],
    ["Problem Space", record.problem_space],
    ["Anything Else", record.anything_else]
  ];

  const text = [
    `New YB Venture Foundry application from ${record.full_name}`,
    "",
    ...rows.map(([label, value]) => `${label}: ${fieldValue(value)}`)
  ].join("\n");

  const htmlRows = rows
    .map(([label, value]) => `
      <tr>
        <th align="left" style="padding:8px 12px;border-bottom:1px solid #e5e7eb;width:190px;">${escapeHtml(label)}</th>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;white-space:pre-wrap;">${escapeHtml(fieldValue(value))}</td>
      </tr>`)
    .join("");

  return {
    from,
    to,
    replyTo: record.email,
    subject: `New YB application: ${record.full_name}`,
    text,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;color:#111827;line-height:1.5;">
        <h1 style="font-size:20px;margin:0 0 16px;">New YB Venture Foundry application</h1>
        <table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:14px;">
          ${htmlRows}
        </table>
      </div>`
  };
}

function buildSmtpTransport() {
  const smtpUser = process.env.SMTP_USER;
  const smtpPassword = process.env.SMTP_APP_PASSWORD?.replace(/\s+/g, "");

  if (!smtpUser || !smtpPassword) return null;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: true,
    auth: {
      user: smtpUser,
      pass: smtpPassword
    }
  });
}

async function sendApplicationNotification(record) {
  const smtpTransport = buildSmtpTransport();
  if (smtpTransport) {
    const message = buildApplicationNotification(record);
    await smtpTransport.sendMail(message);
    return { sent: true, provider: "smtp" };
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    console.warn("SMTP credentials and RESEND_API_KEY are not configured; application email notification skipped");
    return { skipped: true };
  }

  const message = buildApplicationNotification(record);
  const emailResponse = await fetch(RESEND_EMAIL_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      ...message,
      reply_to: message.replyTo,
      replyTo: undefined
    })
  });

  if (!emailResponse.ok) {
    const details = await emailResponse.text();
    throw new Error(`Resend rejected notification email: ${emailResponse.status} ${details}`);
  }

  return { sent: true, provider: "resend" };
}

async function storeApplication(record) {
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

  // Supabase is an optional backup. Email delivery is the source of truth for
  // an application, so a missing or unavailable database must not take the
  // form offline.
  if (!supabaseUrl || !supabaseSecretKey) {
    console.warn("Supabase is not configured; application will be kept in email only");
    return { stored: false, skipped: true };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const supabaseResponse = await fetch(`${supabaseUrl}/rest/v1/applications`, {
      method: "POST",
      headers: {
        apikey: supabaseSecretKey,
        Authorization: `Bearer ${supabaseSecretKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify(record),
      signal: controller.signal
    });

    if (!supabaseResponse.ok) {
      const details = await supabaseResponse.text();
      console.error("Supabase rejected an application", supabaseResponse.status, details);
      return { stored: false };
    }

    return { stored: true };
  } catch (error) {
    console.error("Application backup storage failed", error instanceof Error ? error.message : error);
    return { stored: false };
  } finally {
    clearTimeout(timeout);
  }
}

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");

  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Method not allowed" });
  }

  let body;
  try {
    body = parseBody(request.body);
  } catch {
    return response.status(400).json({ error: "Invalid request body" });
  }

  // Honeypot submissions receive a normal success response so bots get no feedback.
  if (typeof body.website_url === "string" && body.website_url.trim()) {
    return response.status(201).json({ ok: true });
  }

  const { record, errors } = validateApplication(body);
  if (errors.length) return response.status(400).json({ error: "Invalid application", fields: errors });

  try {
    try {
      const notification = await sendApplicationNotification(record);
      if (!notification.sent) {
        console.error("Application notification could not be sent");
        return response.status(503).json({ error: "Application email is temporarily unavailable" });
      }
      console.log("Application notification sent", notification.provider);
    } catch (error) {
      console.error("Application notification failed", error instanceof Error ? error.message : error);
      return response.status(502).json({ error: "Unable to send application email" });
    }

    const storage = await storeApplication(record);
    if (!storage.stored && !storage.skipped) {
      console.warn("Application email sent; database backup was unavailable");
    }

    return response.status(201).json({ ok: true });
  } catch (error) {
    console.error("Application submission failed", error instanceof Error ? error.message : error);
    return response.status(502).json({ error: "Unable to process application" });
  }
}

export { buildApplicationNotification, sendApplicationNotification, storeApplication, validateApplication };
