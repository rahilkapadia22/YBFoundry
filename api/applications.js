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

  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !supabaseSecretKey) {
    console.error("Supabase environment variables are not configured");
    return response.status(503).json({ error: "Applications are temporarily unavailable" });
  }

  try {
    const supabaseResponse = await fetch(`${supabaseUrl}/rest/v1/applications`, {
      method: "POST",
      headers: {
        apikey: supabaseSecretKey,
        Authorization: `Bearer ${supabaseSecretKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify(record)
    });

    if (!supabaseResponse.ok) {
      const details = await supabaseResponse.text();
      console.error("Supabase rejected an application", supabaseResponse.status, details);
      return response.status(502).json({ error: "Unable to save application" });
    }

    return response.status(201).json({ ok: true });
  } catch (error) {
    console.error("Application storage failed", error instanceof Error ? error.message : error);
    return response.status(502).json({ error: "Unable to save application" });
  }
}

export { validateApplication };
