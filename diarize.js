const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const SEG_URL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-segmentation-models/sherpa-onnx-pyannote-segmentation-3-0.tar.bz2';
const EMB_URL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/3dspeaker_speech_eres2net_base_sv_zh-cn_3dspeaker_16k.onnx';

let cached = null;

function execAsync(cmd, args, timeout = 180000) {
  return new Promise((resolve, reject) => {
    cp.execFile(cmd, args, { timeout, windowsHide: true }, (err, stdout, stderr) => {
      if (err) reject(new Error((stderr || err.message || 'command failed').slice(0, 240)));
      else resolve(stdout);
    });
  });
}

async function ensureModels(modelsDir) {
  fs.mkdirSync(modelsDir, { recursive: true });
  const segPath = path.join(modelsDir, 'sherpa-onnx-pyannote-segmentation-3-0', 'model.onnx');
  const embPath = path.join(modelsDir, '3dspeaker_eres2net.onnx');

  if (!fs.existsSync(segPath)) {
    const tarPath = path.join(modelsDir, 'seg.tar.bz2');
    await execAsync('curl', ['-fL', '-s', '-S', '-o', tarPath, SEG_URL]);
    await execAsync('tar', ['-xjf', tarPath, '-C', modelsDir]);
    try { fs.unlinkSync(tarPath); } catch {}
    if (!fs.existsSync(segPath)) throw new Error('segmentation model missing after extract');
  }
  if (!fs.existsSync(embPath)) {
    const tmp = embPath + '.tmp';
    await execAsync('curl', ['-fL', '-s', '-S', '-o', tmp, EMB_URL]);
    fs.renameSync(tmp, embPath);
  }
  return { segPath, embPath };
}

function readWavFloat32(wavPath) {
  const buf = fs.readFileSync(wavPath);
  if (buf.length <= 44) return new Float32Array(0);
  const n = Math.floor((buf.length - 44) / 2);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = buf.readInt16LE(44 + i * 2) / 32768;
  return out;
}

async function diarizeWav(wavPath, modelsDir) {
  const samples = readWavFloat32(wavPath);
  if (samples.length < 16000) return [];
  const { segPath, embPath } = await ensureModels(modelsDir);
  if (!cached) {
    const sherpa = require('sherpa-onnx-node');
    cached = new sherpa.OfflineSpeakerDiarization({
      segmentation: { pyannote: { model: segPath }, numThreads: 2, debug: 0, provider: 'cpu' },
      embedding: { model: embPath, numThreads: 2, debug: 0, provider: 'cpu' },
      clustering: { numClusters: -1, threshold: 0.55 },
      minDurationOn: 0.3,
      minDurationOff: 0.5
    });
  }
  const segs = cached.process(samples) || [];
  // Re-number clusters 1, 2, 3... in order of first appearance
  const order = new Map();
  let next = 1;
  return segs
    .map(s => {
      if (!order.has(s.speaker)) order.set(s.speaker, next++);
      return { start: s.start, end: s.end, speaker: order.get(s.speaker) };
    })
    .sort((a, b) => a.start - b.start);
}

module.exports = { diarizeWav, ensureModels };
