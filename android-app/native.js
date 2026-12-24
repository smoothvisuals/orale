// Loaded before the app's own script, and only inside the Android app.
// Android's web view has no speech of its own, so this offers the standard speechSynthesis interface using the phone's voice,
// plus the small microphone interface the Talk section expects.
(() => {
  const call = (method, options = {}) => window.Capacitor.nativePromise('OraleSpeech', method, options);

  class Synth extends EventTarget {
    voices = [];
    getVoices() { return this.voices; }
    speak(u) { call('speak', { text: u.text, rate: u.rate, english: /^en/.test(u.lang) }).catch(e => console.warn('speak', e.message)); }
    cancel() { call('stop').catch(() => {}); }
    async refresh() {
      const { lang } = await call('voice');
      if (lang === this.voices[0]?.lang) return;
      this.voices = lang ? [{ lang, name: lang, localService: true, default: true }] : [];
      this.dispatchEvent(new Event('voiceschanged'));
    }
  }
  const synth = new Synth();
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.rate = 1; } };
  // Sent when the voice engine is ready, and again when someone comes back from adding a voice
  addEventListener('oralevoices', () => synth.refresh().catch(() => {}));
  synth.refresh().catch(() => {});

  // Opens the phone's own "Speak now" window, so the app itself never needs microphone permission
  const on = { state() {}, final() {} };
  let active = false;
  const mic = {
    active: () => active,
    onPartial() {},
    onFinal(f) { on.final = f; },
    onState(f) { on.state = f; },
    async stop() {},
    async start() {
      active = true;
      on.state({ state: 'listening' });
      try {
        const { text } = await call('listen', { language: 'es-MX' });
        if (text) on.final({ text });
      } finally {
        active = false;
        on.state({ state: 'idle' });
      }
    },
  };
  window.ORALE = { shade: dark => call('shade', { dark }).catch(() => {}), mic: call('canListen').then(r => (r.ok ? mic : null), () => null) };
})();
