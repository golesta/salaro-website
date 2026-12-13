'use client';

import { useRef, useState } from 'react';
import Script from 'next/script';

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

// Same structure as the live contact form: Name, Email, Company, Message,
// plus a hidden honeypot ("website") and an invisible Cloudflare Turnstile check.
// /api/contact rejects submissions without a valid Turnstile token.
export default function ContactForm({ idPrefix = 'contact', className = '' }) {
  const [form, setForm] = useState({ name: '', email: '', company: '', message: '', website: '' });
  const [status, setStatus] = useState('idle');
  const turnstileRef = useRef(null);
  const turnstileWidgetId = useRef(null);
  const turnstileToken = useRef('');

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setStatus((current) => current === 'error' ? 'idle' : current);
  }

  const renderTurnstile = () => {
    if (!window.turnstile || !turnstileRef.current || turnstileWidgetId.current) return;
    turnstileWidgetId.current = window.turnstile.render(turnstileRef.current, {
      sitekey: TURNSTILE_SITE_KEY,
      size: 'invisible',
      callback: (token) => { turnstileToken.current = token; },
      'expired-callback': () => { turnstileToken.current = ''; },
    });
  };

  async function handleSubmit(event) {
    event.preventDefault();
    if (form.website) return; // honeypot tripped
    setStatus('sending');

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, turnstileToken: turnstileToken.current }),
      });
      setStatus(response.ok ? 'sent' : 'error');
    } catch {
      setStatus('error');
    } finally {
      if (window.turnstile && turnstileWidgetId.current) window.turnstile.reset(turnstileWidgetId.current);
      turnstileToken.current = '';
    }
  }

  if (status === 'sent') {
    return (
      <div className="shared-contact-success" role="status">
        <h3 className="serif">Thanks — your message has been sent.</h3>
        <p>We’ll reply within one working day.</p>
      </div>
    );
  }

  return (
    <form className={`shared-contact-form ${className}`} onSubmit={handleSubmit}>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" onReady={renderTurnstile} />
      <div className="shared-contact-field">
        <label htmlFor={`${idPrefix}-name`}>Name</label>
        <input id={`${idPrefix}-name`} name="name" autoComplete="name" required value={form.name} onChange={(event) => updateField('name', event.target.value)} />
      </div>
      <div className="shared-contact-field">
        <label htmlFor={`${idPrefix}-email`}>Email</label>
        <input id={`${idPrefix}-email`} name="email" type="email" autoComplete="email" required value={form.email} onChange={(event) => updateField('email', event.target.value)} />
      </div>
      <div className="shared-contact-field">
        <label htmlFor={`${idPrefix}-company`}>Company <span>(optional)</span></label>
        <input id={`${idPrefix}-company`} name="company" autoComplete="organization" value={form.company} onChange={(event) => updateField('company', event.target.value)} />
      </div>
      <div className="shared-contact-field">
        <label htmlFor={`${idPrefix}-message`}>Message</label>
        <textarea id={`${idPrefix}-message`} name="message" rows="4" required value={form.message} onChange={(event) => updateField('message', event.target.value)} />
      </div>
      <div className="shared-contact-hp" aria-hidden="true">
        <label htmlFor={`${idPrefix}-website`}>Website</label>
        <input id={`${idPrefix}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={(event) => updateField('website', event.target.value)} />
      </div>
      <div ref={turnstileRef} />
      {status === 'error' && <p className="shared-contact-error" role="alert">We couldn’t send your message. Please email <a href="mailto:hello@salaro.com">hello@salaro.com</a>.</p>}
      <p className="shared-contact-privacy">By sending this form, you agree to our <a href="/privacy">Privacy Policy</a>.</p>
      <button type="submit" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send message'} <span aria-hidden="true">→</span></button>
    </form>
  );
}
