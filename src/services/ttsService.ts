// Text-to-Speech Service using Web Speech API

import { TTSSettings } from '../types';

export interface Voice {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
}

// Check if TTS is supported
export function isTTSSupported(): boolean {
  return 'speechSynthesis' in window;
}

// Get available voices
export function getAvailableVoices(): Voice[] {
  if (!isTTSSupported()) return [];
  
  return window.speechSynthesis.getVoices().map(voice => ({
    voiceURI: voice.voiceURI,
    name: voice.name,
    lang: voice.lang,
    localService: voice.localService,
  }));
}

// Wait for voices to load (they may not be immediately available)
export function waitForVoices(): Promise<Voice[]> {
  return new Promise((resolve) => {
    if (!isTTSSupported()) {
      resolve([]);
      return;
    }

    const voices = getAvailableVoices();
    if (voices.length > 0) {
      resolve(voices);
      return;
    }

    // Voices may load asynchronously
    const onVoicesChanged = () => {
      const loadedVoices = getAvailableVoices();
      if (loadedVoices.length > 0) {
        window.speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
        resolve(loadedVoices);
      }
    };

    window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged);
    
    // Timeout after 3 seconds
    setTimeout(() => {
      window.speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
      resolve(getAvailableVoices());
    }, 3000);
  });
}

// Get voices filtered by language
export function getVoicesForLanguage(langCode: string): Voice[] {
  const voices = getAvailableVoices();
  return voices.filter(voice => 
    voice.lang.toLowerCase().startsWith(langCode.toLowerCase())
  );
}

// Find the best voice for a language
export function findBestVoice(langCode: string, preferredVoiceURI?: string | null): SpeechSynthesisVoice | null {
  if (!isTTSSupported()) return null;

  const voices = window.speechSynthesis.getVoices();
  
  // Try to find preferred voice first
  if (preferredVoiceURI) {
    const preferred = voices.find(v => v.voiceURI === preferredVoiceURI);
    if (preferred) return preferred;
  }

  // Find voices matching the language
  const matchingVoices = voices.filter(voice => 
    voice.lang.toLowerCase().startsWith(langCode.toLowerCase())
  );

  if (matchingVoices.length === 0) {
    // Fallback to any English voice if target language not found
    const englishVoices = voices.filter(v => v.lang.startsWith('en'));
    return englishVoices[0] || voices[0] || null;
  }

  // Prefer local service voices (usually higher quality)
  const localVoice = matchingVoices.find(v => v.localService);
  return localVoice || matchingVoices[0];
}

// Speak text with TTS
let currentUtterance: SpeechSynthesisUtterance | null = null;

export function speak(
  text: string, 
  langCode: string,
  settings?: TTSSettings,
  onEnd?: () => void,
  onError?: (error: string) => void
): void {
  if (!isTTSSupported()) {
    onError?.('TTS not available on this device');
    return;
  }

  // Cancel any ongoing speech
  stopSpeaking();

  const voice = findBestVoice(langCode, settings?.voiceURI);
  
  if (!voice) {
    onError?.('No voice available for this language');
    return;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = settings?.rate ?? 1.0;
  utterance.pitch = settings?.pitch ?? 1.0;
  utterance.volume = 1.0;

  utterance.onend = () => {
    currentUtterance = null;
    onEnd?.();
  };

  utterance.onerror = (event) => {
    currentUtterance = null;
    if (event.error !== 'canceled') {
      onError?.(event.error);
    }
  };

  currentUtterance = utterance;
  window.speechSynthesis.speak(utterance);
}

// Stop any ongoing speech
export function stopSpeaking(): void {
  if (isTTSSupported()) {
    window.speechSynthesis.cancel();
  }
  currentUtterance = null;
}

// Check if currently speaking
export function isSpeaking(): boolean {
  return isTTSSupported() && (window.speechSynthesis.speaking || currentUtterance !== null);
}

// Pause speech
export function pauseSpeaking(): void {
  if (isTTSSupported()) {
    window.speechSynthesis.pause();
  }
}

// Resume speech
export function resumeSpeaking(): void {
  if (isTTSSupported()) {
    window.speechSynthesis.resume();
  }
}

// Get default TTS settings
export function getDefaultTTSSettings(): TTSSettings {
  return {
    enabled: true,
    voiceURI: null,
    voiceName: null,
    rate: 1.0,
    pitch: 1.0,
  };
}

// Validate rate and pitch values
export function validateTTSSettings(settings: TTSSettings): TTSSettings {
  return {
    enabled: settings.enabled,
    voiceURI: settings.voiceURI,
    voiceName: settings.voiceName,
    rate: Math.max(0.5, Math.min(2.0, settings.rate)),
    pitch: Math.max(0, Math.min(2, settings.pitch)),
  };
}

// Export as object for convenience
export const ttsService = {
  isTTSSupported,
  getAvailableVoices,
  waitForVoices,
  getVoicesForLanguage,
  findBestVoice,
  speak,
  stopSpeaking,
  isSpeaking,
  pauseSpeaking,
  resumeSpeaking,
  getDefaultTTSSettings,
  validateTTSSettings,
};
