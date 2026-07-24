import test from "node:test";
import assert from "node:assert/strict";
import handler, { buildApplicationNotification, validateApplication } from "../api/applications.js";

const validApplication = {
  fullName: "Test Applicant",
  email: "applicant@example.com",
  linkedIn: "https://linkedin.com/in/test-applicant",
  portfolio: "https://example.com",
  college: "Example University",
  degree: "Computer Science",
  gradDate: "May 2026",
  gpa: "3.8 / 4.0",
  advancedCoursework: "Graduate machine learning",
  source: "linkedin",
  whyYb: "I want to investigate meaningful problems and build with a small, ambitious team.",
  initiative: "I organized a student project from scratch and led it from research through launch.",
  rapidLearning: "I learned a new technical stack in one week to ship a working customer prototype.",
  aiUse: "I use AI to explore unfamiliar topics, critique plans, write tests, and speed up research.",
  problemSpace: "I keep returning to education and how adaptive software can improve access to tutoring.",
  anythingElse: "Thank you for considering my application."
};

test("maps a valid application to database columns", () => {
  const { record, errors } = validateApplication(validApplication);
  assert.deepEqual(errors, []);
  assert.equal(record.full_name, "Test Applicant");
  assert.equal(record.linkedin_url, "https://linkedin.com/in/test-applicant");
  assert.equal(record.why_yb, validApplication.whyYb);
});

test("rejects missing and short required answers", () => {
  const { errors } = validateApplication({ ...validApplication, email: "", whyYb: "Too short" });
  assert.ok(errors.includes("email is required"));
  assert.ok(errors.includes("whyYb is too short"));
});

test("rejects unexpected sources and unsafe URLs", () => {
  const { errors } = validateApplication({
    ...validApplication,
    source: "telepathy",
    portfolio: "javascript:alert(1)"
  });
  assert.ok(errors.includes("source is invalid"));
  assert.ok(errors.includes("portfolio_url is invalid"));
});

test("builds a notification email for a submitted application", () => {
  const { record } = validateApplication(validApplication);
  const message = buildApplicationNotification(record, {
    from: "YB Venture Foundry <applications@ybventurefoundry.com>",
    to: "info@ybventurefoundry.com"
  });

  assert.equal(message.to, "info@ybventurefoundry.com");
  assert.equal(message.reply_to, "applicant@example.com");
  assert.match(message.subject, /Test Applicant/);
  assert.match(message.text, /Why YB\?/);
  assert.match(message.html, /New YB Venture Foundry application/);
});

test("honeypot submissions return success without storage", async () => {
  const headers = new Map();
  let statusCode = 0;
  let jsonBody;
  const response = {
    setHeader(name, value) {
      headers.set(name, value);
    },
    status(code) {
      statusCode = code;
      return {
        json(body) {
          jsonBody = body;
          return body;
        }
      };
    }
  };

  await handler({ method: "POST", body: { website_url: "https://spam.example" } }, response);

  assert.equal(statusCode, 201);
  assert.deepEqual(jsonBody, { ok: true });
  assert.equal(headers.get("Cache-Control"), "no-store");
});
