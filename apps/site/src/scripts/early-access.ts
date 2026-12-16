// SPDX-License-Identifier: Apache-2.0
// The Authoro-Cloud early-access form. It sends nothing itself: Send writes the
// request into an email in the visitor's own email app, addressed to Authoro,
// and shows the same text with a Copy button in case no email app opens. The
// site's policy forbids forms that post anywhere, and this one never does.

import { CONTACT_EMAIL } from "../site";

const SUBJECT = "Authoro-Cloud early access request";

interface Request {
  name: string;
  email: string;
  role: string;
}

function requestText({ name, email, role }: Request): string {
  return [
    "Hello Authoro,",
    "",
    "I'd like early access to Authoro-Cloud.",
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Role: ${role}`,
  ].join("\n");
}

/** A mailto address, with line breaks as CRLF, the way RFC 6068 asks. */
function mailtoHref(text: string): string {
  const body = text.replace(/\n/g, "\r\n");
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(body)}`;
}

function start(form: HTMLFormElement, sent: HTMLElement): void {
  const text = sent.querySelector<HTMLElement>("[data-request-text]")!;
  const mailLink = sent.querySelector<HTMLAnchorElement>("[data-mail-link]")!;
  const title = sent.querySelector<HTMLElement>("[data-sent-title]")!;
  const copy = sent.querySelector<HTMLButtonElement>("[data-copy]")!;
  const status = sent.querySelector<HTMLElement>("[data-copy-status]")!;

  form.hidden = false;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const field = (name: string) =>
      String(data.get(name) ?? "")
        .replace(/\s+/g, " ")
        .trim();
    const request = requestText({ name: field("name"), email: field("email"), role: field("role") });
    const href = mailtoHref(request);
    text.textContent = request;
    mailLink.href = href;
    status.textContent = "";
    sent.hidden = false;
    title.focus();
    window.location.href = href;
  });

  copy.addEventListener("click", () => {
    const done = () => {
      status.textContent = `Copied. Paste it into an email to ${CONTACT_EMAIL}.`;
    };
    const selectIt = () => {
      const range = document.createRange();
      range.selectNodeContents(text);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(range);
      status.textContent = "The request is selected: copy it, then paste it into an email.";
    };
    if (navigator.clipboard) navigator.clipboard.writeText(text.textContent ?? "").then(done, selectIt);
    else selectIt();
  });
}

const form = document.querySelector<HTMLFormElement>("[data-early-access]");
const sent = document.querySelector<HTMLElement>("[data-early-access-sent]");
if (form && sent) start(form, sent);
