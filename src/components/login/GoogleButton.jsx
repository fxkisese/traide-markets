import { useEffect, useRef, useState } from 'react';
import { base44, IS_LOCAL } from '../../api/base44Client';
import { isNative } from '../../lib/platform';

/**
 * "Sign in with Google" (Google Identity Services). Google renders the button; a click opens Google's
 * own popup, and Google hands back an ID token ("credential") that the server checks (server/google.js).
 *
 * Not shown inside the store apps: Google refuses sign-in inside app web views (disallowed_useragent).
 * Doing it there needs a native Google sign-in plugin and an Android/iOS OAuth client.
 */
const SCRIPT = 'https://accounts.google.com/gsi/client';
let scriptPromise = null;
let providersPromise = null;
let initializedFor = null;
let onCredential = null; // the visible button's handler (only one is on screen at a time)

function loadScript() {
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('Google sign-in did not load.')));
    s.onerror = () => { scriptPromise = null; reject(new Error('Could not reach Google. Check your connection.')); };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/** The server's Google client ID, or null when Google sign-in is off (or cannot work here). */
export function useGoogleClientId() {
  const [id, setId] = useState(null);
  useEffect(() => {
    if (IS_LOCAL || isNative() || !base44.auth.providers) return undefined;
    let live = true;
    providersPromise ??= base44.auth.providers();
    providersPromise.then((p) => live && setId(p?.google || null));
    return () => { live = false; };
  }, []);
  return id;
}

/**
 * text: 'signin_with' | 'signup_with' | 'continue_with'. onCredential(credential) gets the ID token.
 * onError(message) is called if Google's script cannot load.
 */
export default function GoogleButton({ clientId, text = 'signin_with', onCredential: handler, onError, className }) {
  const box = useRef(null);
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!clientId) return undefined;
    let live = true;
    const mine = (credential) => handlerRef.current?.(credential);
    onCredential = mine;
    loadScript().then((gsi) => {
      if (!live || !box.current) return;
      if (initializedFor !== clientId) {
        gsi.initialize({
          client_id: clientId,
          callback: (r) => r?.credential && onCredential?.(r.credential),
          ux_mode: 'popup',
          auto_select: false,
          cancel_on_tap_outside: true,
          itp_support: true,
        });
        initializedFor = clientId;
      }
      const width = Math.max(200, Math.min(400, Math.round(box.current.getBoundingClientRect().width)));
      box.current.innerHTML = '';
      gsi.renderButton(box.current, { type: 'standard', theme: 'filled_black', size: 'large', shape: 'pill', text, logo_alignment: 'center', width });
    }).catch((e) => live && onError?.(e.message));
    return () => {
      live = false;
      if (onCredential === mine) onCredential = null;
    };
  }, [clientId, text, onError]);

  if (!clientId) return null;
  return <div ref={box} className={className} style={{ minHeight: 44, display: 'flex', justifyContent: 'center', colorScheme: 'normal' }} />;
}
