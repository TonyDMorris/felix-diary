"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  onCapture: (blob: Blob, filename: string) => void;
  onCancel: () => void;
};

export function MicCapture({ onCapture, onCancel }: Props) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const meterRef = useRef<HTMLDivElement>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const ctx = new AudioContext();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        analyserRef.current = analyser;
        tick();
      })
      .catch((err) => setError(err?.message ?? "Microphone not available"));

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    };
  }, []);

  function tick() {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(data);
    const avg = data.reduce((a, b) => a + b, 0) / data.length;
    if (meterRef.current) {
      meterRef.current.style.width = `${Math.min(100, (avg / 128) * 100)}%`;
    }
    rafRef.current = requestAnimationFrame(tick);
  }

  function startRecording() {
    if (!streamRef.current) return;
    chunksRef.current = [];
    const recorder = new MediaRecorder(streamRef.current, { mimeType: pickAudioMime() });
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
      onCapture(blob, `audio-${Date.now()}.webm`);
    };
    recorder.start();
    recorderRef.current = recorder;
    setRecording(true);
  }

  function stopRecording() {
    recorderRef.current?.stop();
    setRecording(false);
  }

  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {error && <p style={{ color: "var(--accent)" }}>{error}</p>}
      <div style={{ height: 24, background: "var(--bg)", borderRadius: 12, border: "3px solid var(--ink)", overflow: "hidden" }}>
        <div ref={meterRef} style={{ height: "100%", width: "0%", background: "var(--accent-2)", transition: "width 60ms linear" }} />
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {!recording && <button className="btn btn-primary" onClick={startRecording}>Start recording</button>}
        {recording && <button className="btn btn-primary" onClick={stopRecording}>Stop</button>}
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

function pickAudioMime(): string {
  const opts = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  for (const o of opts) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(o)) return o;
  }
  return "audio/webm";
}
