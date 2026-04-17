import { useState, useRef, useCallback } from 'react';

// Filler words to strip
const FILLERS = /\b(uh|um|like|you know|so|actually|basically|literally|right)\b,?\s*/gi;

// Voice command patterns → structured updates
const COMMANDS = [
  { pattern: /^clear( that)?$/i, action: () => ({ clear: true }) },
  { pattern: /^(stop|done|finish)$/i, action: () => ({ stop: true }) },
  { pattern: /^new line$/i, action: () => ({ insert: '\n' }) },
  { pattern: /^add tag[:\s]+(.+)$/i, action: (m) => ({ tag: m[1].trim() }) },
  { pattern: /^add emotion[:\s]+(.+)$/i, action: (m) => ({ emotion: m[1].trim() }) },
  { pattern: /^mark (trade )?quality[:\s]+(.+)$/i, action: (m) => ({ quality: m[2].trim().toUpperCase() }) },
  { pattern: /^set strategy[:\s]+(.+)$/i, action: (m) => ({ setup_type: m[1].trim() }) },
  { pattern: /^set session[:\s]+(.+)$/i, action: (m) => ({ session: m[1].trim() }) },
];

function parseCommand(text) {
  for (const cmd of COMMANDS) {
    const m = text.match(cmd.pattern);
    if (m) return cmd.action(m);
  }
  return null;
}

function cleanTranscript(text) {
  return text
    .replace(FILLERS, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function useVoiceInput({ onCommand } = {}) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState(null);
  const recognitionRef = useRef(null);

  const supported = typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const start = useCallback(() => {
    if (!supported) { setError('Speech recognition not supported in this browser.'); return; }
    setError(null);
    setTranscript('');

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SR();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) final += t;
        else interim += t;
      }
      const cleaned = cleanTranscript(final || interim);
      setTranscript(cleaned);

      // Check for commands on final results
      if (final && onCommand) {
        const cmd = parseCommand(cleaned);
        if (cmd) {
          if (cmd.stop) { stop(); return; }
          onCommand(cmd);
          if (!cmd.insert) setTranscript(''); // clear after command
        }
      }
    };

    recognition.onerror = (e) => {
      if (e.error === 'not-allowed') setError('Microphone permission denied. Please enable it in browser settings.');
      else setError('Voice unavailable — try again.');
      setListening(false);
    };

    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, [supported, onCommand]);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  const toggle = useCallback(() => {
    if (listening) stop();
    else start();
  }, [listening, start, stop]);

  const clear = useCallback(() => setTranscript(''), []);

  return { listening, transcript, error, supported, toggle, stop, clear, parseCommand };
}