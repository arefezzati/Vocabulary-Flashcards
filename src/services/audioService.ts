// Audio Recording Service using MediaRecorder API

export interface AudioRecorderState {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  error: string | null;
}

let mediaRecorder: MediaRecorder | null = null;
let audioChunks: Blob[] = [];
let recordingStartTime: number = 0;

// Check if audio recording is supported
export function isRecordingSupported(): boolean {
  return !!(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function' && window.MediaRecorder);
}

// Request microphone permission
export async function requestMicrophonePermission(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // Stop all tracks immediately after getting permission
    stream.getTracks().forEach(track => track.stop());
    return true;
  } catch (error) {
    console.error('Microphone permission denied:', error);
    return false;
  }
}

// Start recording
export async function startRecording(): Promise<void> {
  if (!isRecordingSupported()) {
    throw new Error('Audio recording is not supported in this browser');
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ 
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        sampleRate: 44100,
      }
    });

    audioChunks = [];
    
    // Try to use webm/opus, fallback to other formats
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : 'audio/wav';

    mediaRecorder = new MediaRecorder(stream, { mimeType });
    
    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        audioChunks.push(event.data);
      }
    };

    mediaRecorder.start(100); // Collect data every 100ms
    recordingStartTime = Date.now();
  } catch (error) {
    console.error('Failed to start recording:', error);
    throw error;
  }
}

// Stop recording and return the audio blob
export async function stopRecording(): Promise<Blob | null> {
  return new Promise((resolve, reject) => {
    if (!mediaRecorder || mediaRecorder.state === 'inactive') {
      resolve(null);
      return;
    }

    mediaRecorder.onstop = () => {
      // Stop all tracks
      mediaRecorder?.stream.getTracks().forEach(track => track.stop());
      
      if (audioChunks.length === 0) {
        resolve(null);
        return;
      }

      const mimeType = mediaRecorder?.mimeType || 'audio/webm';
      const audioBlob = new Blob(audioChunks, { type: mimeType });
      audioChunks = [];
      resolve(audioBlob);
    };

    mediaRecorder.onerror = () => {
      reject(new Error('Recording error'));
    };

    mediaRecorder.stop();
  });
}

// Cancel recording without saving
export function cancelRecording(): void {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stream.getTracks().forEach(track => track.stop());
    mediaRecorder.stop();
  }
  audioChunks = [];
  mediaRecorder = null;
}

// Get current recording state
export function getRecordingState(): AudioRecorderState {
  const isRecording = mediaRecorder?.state === 'recording';
  const isPaused = mediaRecorder?.state === 'paused';
  const duration = isRecording || isPaused 
    ? Math.floor((Date.now() - recordingStartTime) / 1000) 
    : 0;

  return {
    isRecording,
    isPaused,
    duration,
    error: null,
  };
}

// Play audio blob
export function playAudioBlob(blob: Blob): Promise<void> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    
    audio.onended = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to play audio'));
    };
    
    audio.play().catch(reject);
  });
}

// Create audio URL from blob for preview
export function createAudioURL(blob: Blob): string {
  return URL.createObjectURL(blob);
}

// Revoke audio URL when done
export function revokeAudioURL(url: string): void {
  URL.revokeObjectURL(url);
}

// Convert blob to base64 (for smaller storage if needed)
export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      resolve(reader.result as string);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Convert base64 back to blob
export function base64ToBlob(base64: string): Blob {
  const parts = base64.split(',');
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'audio/webm';
  const byteString = atob(parts[1]);
  const arrayBuffer = new ArrayBuffer(byteString.length);
  const uint8Array = new Uint8Array(arrayBuffer);
  
  for (let i = 0; i < byteString.length; i++) {
    uint8Array[i] = byteString.charCodeAt(i);
  }
  
  return new Blob([uint8Array], { type: mime });
}

// Export as object for convenience
export const audioService = {
  isRecordingSupported,
  requestMicrophonePermission,
  startRecording,
  stopRecording,
  cancelRecording,
  getRecordingState,
  playAudioBlob,
  createAudioURL,
  revokeAudioURL,
  blobToBase64,
  base64ToBlob,
};
