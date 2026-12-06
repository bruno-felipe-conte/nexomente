import { log } from '../../core/log.js';
/**
 * NexoMente - Decodificador Acústico, DSP Vocal, Anti-Cancelamento de Fase e Fonética PT-BR
 * 
 * Inspirado e adaptado das técnicas de ponta de processamento de áudio do VoiceStudio:
 * - Anti-aliasing cascateado e reamostragem precisa para 16000Hz (nativo do Kaldi/Vosk).
 * - Anti-cancelamento de fase para microfones duplos de laptops/fones no Windows.
 * - Gating de silêncio a -50dBFS para evitar alucinações ASR em ruído de fundo.
 * - Cadeia de estúdio DSP vocal (Highpass 85Hz + Boost de Presença 2.8kHz + Compressor Dinâmico).
 * - Detecção acústica de núcleos silábicos em tempo real para Cadência Poética (Hz / WPM) e Voicing.
 * - Decodificador fonético Metaphone PT-BR com tolerância a reduções vocálicas e homófonos.
 */

// ── 1. CADEIA DSP VOCAL (Web Audio API) ──────────────────────────────────────

/**
 * Cria a cadeia completa de tratamento de estúdio para voz falada.
 * Corta apenas rumble mecânico/DC, protege contra aliasing (>7.6kHz) e nivela picos suavemente.
 */
export function createVoiceDSPChain(audioContext, sourceNode) {
  if (!audioContext || !sourceNode) return { outputNode: sourceNode, nodes: [] };

  const nodes = [];

  // A. High-pass suave (70Hz): remove apenas rumble mecânico/DC sem cortar corpo da voz
  const highpass = audioContext.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 70;
  highpass.Q.value = Math.SQRT1_2;
  nodes.push(highpass);

  // B. Low-pass único de proteção anti-aliasing (7600Hz alinhado ao mfcc.conf do Vosk)
  const lowpass = audioContext.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 7600;
  lowpass.Q.value = Math.SQRT1_2;
  nodes.push(lowpass);

  // C. Ganho suave de compensação (1.25x) para microfones de notebook com nível baixo
  if (typeof audioContext.createGain === 'function') {
    const makeupGain = audioContext.createGain();
    makeupGain.gain.value = 1.25;
    nodes.push(makeupGain);
  }

  // D. Compressor leve apenas para evitar clipping em picos fortes
  const compressor = audioContext.createDynamicsCompressor();
  compressor.threshold.value = -12.0; // dB
  compressor.knee.value = 12.0;
  compressor.ratio.value = 2.5;
  compressor.attack.value = 0.005; // 5ms
  compressor.release.value = 0.120; // 120ms
  nodes.push(compressor);

  // Conexão linear em cascata: source -> HP -> LP -> Gain -> Comp
  let currentNode = sourceNode;
  for (const nextNode of nodes) {
    try {
      currentNode.connect(nextNode);
      currentNode = nextNode;
    } catch (err) {
      log.warn('[AudioDecoder] Falha ao encadear nó DSP:', err);
    }
  }

  return {
    outputNode: currentNode,
    nodes,
    disconnect: () => {
      for (const node of nodes) {
        try {
          node.disconnect();
        } catch {
          // ignora nós já desconectados
        }
      }
    }
  };
}

// ── 2. PROCESSAMENTO DE ÁUDIO PCM 16kHz & ANTI-CANCELAMENTO DE FASE ──────────

const SILENCE_FLOOR_LINEAR = 0.00316; // -50 dBFS: abaixo disso é silêncio/ruído estático

/**
 * Converte canais estéreo para mono protegendo contra cancelamento de fase destrutivo.
 * Se o canal esquerdo e direito estiverem em oposição de fase (comum em laptops),
 * somar ambos resultaria em silêncio. Esta função detecta a inversão e seleciona o canal dominante.
 */
export function downmixAntiPhase(channelLeft, channelRight) {
  if (!channelRight || channelRight.length === 0) return channelLeft;
  const len = Math.min(channelLeft.length, channelRight.length);
  
  let sumSqL = 0;
  let sumSqR = 0;
  let sumSqMix = 0;

  for (let i = 0; i < len; i++) {
    const l = channelLeft[i];
    const r = channelRight[i];
    const mix = 0.5 * (l + r);
    sumSqL += l * l;
    sumSqR += r * r;
    sumSqMix += mix * mix;
  }

  const rmsL = Math.sqrt(sumSqL / len);
  const rmsR = Math.sqrt(sumSqR / len);
  const rmsMix = Math.sqrt(sumSqMix / len);
  const maxChannelRms = Math.max(rmsL, rmsR);

  // Se a média mono tem menos da metade da energia do canal mais forte, há cancelamento de fase
  if (maxChannelRms > SILENCE_FLOOR_LINEAR && rmsMix < 0.5 * maxChannelRms) {
    return rmsL >= rmsR ? channelLeft : channelRight;
  }

  const mono = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    mono[i] = 0.5 * (channelLeft[i] + channelRight[i]);
  }
  return mono;
}

/**
 * Reamostrador interpolado de alta fidelidade para 16000Hz com Silence Floor Gate.
 * Garante que o Vosk receba exatamente 16.000 amostras por segundo.
 */
export function resampleAndGateAudio(audioBuffer, sourceRate, targetRate = 16000) {
  if (!audioBuffer || audioBuffer.length === 0) return new Float32Array(0);

  // 1. Aplicação do Silence Floor Gate (-50 dBFS)
  let sumSquares = 0;
  for (let i = 0; i < audioBuffer.length; i++) {
    sumSquares += audioBuffer[i] * audioBuffer[i];
  }
  const frameRms = Math.sqrt(sumSquares / audioBuffer.length);

  // Se o buffer estiver abaixo do piso de ruído, zerar para não alimentar alucinações no Kaldi
  if (frameRms < SILENCE_FLOOR_LINEAR) {
    const cleanSilenceLen = sourceRate === targetRate 
      ? audioBuffer.length 
      : Math.round((audioBuffer.length * targetRate) / sourceRate);
    return new Float32Array(cleanSilenceLen);
  }

  if (sourceRate === targetRate) {
    return audioBuffer;
  }

  // 2. Reamostragem com interpolação linear anti-aliasing
  const inputLength = audioBuffer.length;
  const outputLength = Math.max(1, Math.round((inputLength * targetRate) / sourceRate));
  const output = new Float32Array(outputLength);
  const step = sourceRate / targetRate;

  for (let outIdx = 0; outIdx < outputLength; outIdx++) {
    const srcPos = outIdx * step;
    const lowIdx = Math.min(Math.floor(srcPos), inputLength - 1);
    const highIdx = Math.min(lowIdx + 1, inputLength - 1);
    const frac = srcPos - lowIdx;
    output[outIdx] = audioBuffer[lowIdx] + (audioBuffer[highIdx] - audioBuffer[lowIdx]) * frac;
  }

  return output;
}

/**
 * Reamostra PCM para 16000Hz preservando voz baixa (sem hard-gate destrutivo)
 * e aplica ganho adaptativo suave com limiter para alimentar o VAD do Kaldi/Vosk.
 */
export function prepareAudioFrameForASR(audioBuffer, sourceRate, targetRate = 16000) {
  if (!audioBuffer || audioBuffer.length === 0) return new Float32Array(0);

  const inputLength = audioBuffer.length;
  const outputLength = sourceRate === targetRate
    ? inputLength
    : Math.max(1, Math.round((inputLength * targetRate) / sourceRate));
  const output = new Float32Array(outputLength);

  if (sourceRate === targetRate) {
    output.set(audioBuffer);
  } else {
    const step = sourceRate / targetRate;
    for (let outIdx = 0; outIdx < outputLength; outIdx++) {
      const srcPos = outIdx * step;
      const lowIdx = Math.min(Math.floor(srcPos), inputLength - 1);
      const highIdx = Math.min(lowIdx + 1, inputLength - 1);
      const frac = srcPos - lowIdx;
      output[outIdx] = audioBuffer[lowIdx] + (audioBuffer[highIdx] - audioBuffer[lowIdx]) * frac;
    }
  }

  let peak = 0;
  for (let i = 0; i < outputLength; i++) {
    const abs = Math.abs(output[i]);
    if (abs > peak) peak = abs;
  }

  if (peak > 0.004 && peak < 0.18) {
    const gain = Math.min(4.0, 0.25 / peak);
    for (let i = 0; i < outputLength; i++) {
      const amplified = output[i] * gain;
      output[i] = amplified > 0.95 ? 0.95 : amplified < -0.95 ? -0.95 : amplified;
    }
  } else if (peak > 0.95) {
    const scale = 0.95 / peak;
    for (let i = 0; i < outputLength; i++) {
      output[i] *= scale;
    }
  }

  return output;
}

// ── 3. TELEMETRIA REAL DE PROSÓDIA, CADÊNCIA & DICÇÃO ────────────────────────

export class RealtimeProsodyAnalyzer {
  constructor(sampleRate = 16000) {
    this.sampleRate = sampleRate;
    this.minNucleusGapSamples = Math.round(0.080 * sampleRate); // Mínimo 80ms entre sílabas
    this.historyFrames = [];
    this.nucleusCount = 0;
    this.activeSpeechFrames = 0;
    this.totalFrames = 0;
    this.startTime = Date.now();
    this.lastNucleusSampleIndex = -999999;
    this.totalSamplesProcessed = 0;
  }

  reset() {
    this.historyFrames = [];
    this.nucleusCount = 0;
    this.activeSpeechFrames = 0;
    this.totalFrames = 0;
    this.startTime = Date.now();
    this.lastNucleusSampleIndex = -999999;
    this.totalSamplesProcessed = 0;
  }

  processFrame(pcm16k) {
    if (!pcm16k || pcm16k.length === 0) return null;
    this.totalFrames++;

    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < pcm16k.length; i++) {
      const abs = Math.abs(pcm16k[i]);
      if (abs > peak) peak = abs;
      sumSq += abs * abs;
    }
    const rms = Math.sqrt(sumSq / pcm16k.length);
    const isVoiced = rms > SILENCE_FLOOR_LINEAR * 2.0;

    if (isVoiced) {
      this.activeSpeechFrames++;
    }

    // Detecção de núcleo silábico por variação de energia local
    const frameIndex = this.totalSamplesProcessed;
    if (isVoiced && peak > 0.05) {
      if (frameIndex - this.lastNucleusSampleIndex >= this.minNucleusGapSamples) {
        this.nucleusCount++;
        this.lastNucleusSampleIndex = frameIndex;
      }
    }

    this.totalSamplesProcessed += pcm16k.length;

    const elapsedSeconds = Math.max(0.5, (Date.now() - this.startTime) / 1000);
    const syllableRateHz = parseFloat((this.nucleusCount / elapsedSeconds).toFixed(2));
    const estimatedWpm = Math.round(syllableRateHz * 60 / 1.8); // Média de ~1.8 sílabas por palavra em PT
    const voicedRatio = this.totalFrames > 0 
      ? Math.min(100, Math.round((this.activeSpeechFrames / this.totalFrames) * 100))
      : 0;

    // Normalização acústica de cadência para versos: 2.5 a 4.5 sílabas/segundo é a cadência perfeita de poesia
    let cadenciaScore = 100;
    if (syllableRateHz < 1.5) {
      cadenciaScore = Math.max(40, Math.round((syllableRateHz / 1.5) * 85));
    } else if (syllableRateHz > 5.5) {
      cadenciaScore = Math.max(50, Math.round(100 - (syllableRateHz - 5.5) * 15));
    }

    return {
      rms,
      audioLevel: Math.min(100, Math.round(rms * 400)),
      syllableRateHz,
      estimatedWpm,
      voicedRatio,
      cadenciaScore
    };
  }
}

// ── 4. DECODIFICADOR FONÉTICO PT-BR & COMBINAÇÃO LEXICAL ─────────────────────

/**
 * Normaliza strings para análise fonética estrita (minúsculas sem pontuação).
 */
export function normalizarTexto(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .trim();
}

/**
 * Metaphone fonético customizado para o Português Brasileiro.
 * Mapeia variações sonoras idênticas em fala rápida para o mesmo código fonético.
 */
export function codificarFoneticaPtBr(palavra) {
  if (!palavra) return '';
  // Tratar 'ç' antes de NFD remover diacríticos e virar 'c'
  // 'ç' tem som surdo de 'S' (não sonoriza em 'Z' intervocálico)
  let raw = palavra.toLowerCase().replace(/ç/g, 'S');
  let w = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim();
  if (!w) return '';

  // 0. 'h' inicial mudo (ex: 'hoje' -> 'oje', 'há' -> 'a')
  w = w.replace(/^h(?=[a-z])/i, '');

  // 0b. Terminação sem cedilha '-cao'/'-coes' em polissílabos equivale a '-ção'/'-ções'
  if (w.length > 4) {
    w = w.replace(/c(?=ao$|oes$)/g, 'S');
  }

  // 1. Redução do 'r' final em verbos no infinitivo (ex: 'falar' -> 'fala', 'querer' -> 'quere')
  if (w.endsWith('r') && w.length > 2) {
    w = w.slice(0, -1);
  }

  // 2. Redução vocálica átona final (ex: 'salgado' -> 'salgadu', 'noite' -> 'noiti')
  if (w.endsWith('o')) w = w.slice(0, -1) + 'u';
  if (w.endsWith('e')) w = w.slice(0, -1) + 'i';

  // 3. Nasalização ('am' / 'an' / 'ão' -> 'AO')
  w = w.replace(/a[mn]$|ao$/g, 'AO');

  // 4. Consoantes homófonas e contextuais no PT-BR:
  // 'ch' -> 'X', 'x' -> 'X'
  w = w.replace(/ch/g, 'X');
  // 'lh' -> 'LI', 'nh' -> 'NI'
  w = w.replace(/lh/g, 'LI').replace(/nh/g, 'NI');
  // 'qu'/'gu' antes de e/i
  w = w.replace(/qu(?=[ei])/g, 'K').replace(/gu(?=[ei])/g, 'G');
  // 'g' antes de e/i -> 'J'
  w = w.replace(/g(?=[ei])/g, 'J');
  // ç, sc/sç antes de e/i, xc, ss -> 'S' (som sibilante surdo)
  w = w.replace(/sc(?=[ei])|s[cç]|xc|ç|ss/g, 'S');
  // 'c' antes de e/i -> 'S'; demais 'c' -> 'K' (evita transformar 'canta' em 'santa')
  w = w.replace(/c(?=[ei])/g, 'S');
  w = w.replace(/c/g, 'K');
  // 's' intervocálico -> 'Z' (apenas 's' simples entre vogais, não 'S' maiúsculo derivado de ss/ç)
  w = w.replace(/([aeiou])s([aeiou])/g, '$1Z$2');
  // 'z' final -> 'S' (ex: 'luz' / 'lus')
  w = w.replace(/z$/g, 'S');
  // Todos os 's' restantes viram 'S'
  w = w.replace(/s/g, 'S');
  // 'w' -> 'V', 'y' -> 'I'
  w = w.replace(/w/g, 'V').replace(/y/g, 'I');
  // 'ph' -> 'F'
  w = w.replace(/ph/g, 'F');

  // 5. Eliminar duplicatas adjacentes
  let res = '';
  for (let i = 0; i < w.length; i++) {
    if (i === 0 || w[i] !== w[i - 1]) {
      res += w[i];
    }
  }

  return res.toUpperCase();
}

/**
 * Distância de Levenshtein entre duas strings.
 */
function levenshteinDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const row = new Array(n + 1);
  for (let j = 0; j <= n; j++) row[j] = j;

  for (let i = 1; i <= m; i++) {
    let prev = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(row[j] + 1, prev + 1, row[j - 1] + cost);
      row[j - 1] = prev;
      prev = val;
    }
    row[n] = prev;
  }
  return row[n];
}

/**
 * Similaridade lexical clássica (0.0 a 1.0).
 */
export function calcularSimilaridadeLexical(a, b) {
  if (a === b) return 1.0;
  const normA = normalizarTexto(a);
  const normB = normalizarTexto(b);
  if (!normA || !normB) return 0.0;
  if (normA === normB) return 1.0;

  const maxLen = Math.max(normA.length, normB.length);
  const dist = levenshteinDistance(normA, normB);
  return Math.max(0, 1 - dist / maxLen);
}

/**
 * Avaliação Híbrida: Combina Similaridade Lexical + Código Fonético PT-BR.
 * Permite que pequenas reduções da fala coloquial sejam pontuadas como acerto poético.
 */
export function calcularSimilaridadeFonetica(palavraOuvida, palavraEsperada) {
  const normOuvida = normalizarTexto(palavraOuvida);
  const normEsperada = normalizarTexto(palavraEsperada);

  if (normOuvida === normEsperada) return 1.0;
  if (!normOuvida || !normEsperada) return 0.0;

  // 1. Comparação Fonética PT-BR prioritária (usa strings originais para preservar 'ç' antes do NFD)
  const foneOuvida = codificarFoneticaPtBr(palavraOuvida);
  const foneEsperada = codificarFoneticaPtBr(palavraEsperada);

  const simLexical = calcularSimilaridadeLexical(normOuvida, normEsperada);

  if (foneOuvida && foneOuvida === foneEsperada) {
    // Códigos fonéticos idênticos (ex: salgado/salgadu, coracao/corassao) garantem acerto com 92%
    return Math.max(0.92, simLexical);
  }

  if (simLexical >= 0.82) return simLexical;

  const maxFoneLen = Math.max(foneOuvida.length, foneEsperada.length);
  const distFone = levenshteinDistance(foneOuvida, foneEsperada);
  const simFonetica = maxFoneLen > 0 ? Math.max(0, 1 - distFone / maxFoneLen) : 0;

  // Ponderação: 60% fonética acústica + 40% proximidade de letras
  return Math.max(simLexical, simFonetica * 0.6 + simLexical * 0.4);
}

// ── 5. GRAMÁTICA CONTEXTUAL KALDI & NORMALIZAÇÃO DE TEXTO ────────────────────

/**
 * Extrai vocabulário único de um poema e monta o array de gramática aceito pelo KaldiRecognizer do Vosk.
 * Inclui o token especial "[unk]" para palavras desconhecidas/fora do poema.
 */
export function extrairGramaticaContextual(textoPoemaOuTexto) {
  if (!textoPoemaOuTexto) return null;
  const palavrasComAcento = textoPoemaOuTexto
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .map((p) => p.replace(/^-+|-+$/g, '').trim())
    .filter((p) => p.length >= 1);

  const setPalavras = new Set();
  for (const palavra of palavrasComAcento) {
    setPalavras.add(palavra);
    const semAcento = normalizarTexto(palavra);
    if (semAcento && semAcento !== palavra) {
      setPalavras.add(semAcento);
    }
  }

  if (setPalavras.size === 0) return null;

  // Sempre adicionar token de palavras fora da gramática
  setPalavras.add('[unk]');
  return Array.from(setPalavras);
}

const HOMOFONOS_CURTOS = [
  new Set(['e', 'é']),
  new Set(['o', 'ou']),
  new Set(['a', 'à', 'há', 'ha']),
  new Set(['se', 'si']),
  new Set(['de', 'di']),
  new Set(['um', 'hum']),
  new Set(['nao', 'não']),
  new Set(['que', 'ki']),
  new Set(['do', 'du']),
  new Set(['no', 'nu']),
];

function saoPalavrasCompativeis(ouvida, esperada) {
  const normA = normalizarTexto(ouvida);
  const normB = normalizarTexto(esperada);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const rawA = String(ouvida || '').toLowerCase().trim();
  const rawB = String(esperada || '').toLowerCase().trim();
  for (const grupo of HOMOFONOS_CURTOS) {
    if ((grupo.has(rawA) || grupo.has(normA)) && (grupo.has(rawB) || grupo.has(normB))) {
      return true;
    }
  }

  const sim = calcularSimilaridadeFonetica(ouvida, esperada);
  const limiar = normB.length >= 6 ? 0.60 : 0.65;
  return sim >= limiar;
}

/**
 * Alinha transcrição (parcial ou final) ao verso esperado usando lookahead,
 * fusão de palavras compostas/divididas e tolerância para artigos engolidos.
 */
export function alinharTranscricaoVerso({
  palavrasVerso = [],
  texto = '',
  statusAtual = {},
  ponteiroAtual = 0,
  isFinal = false,
}) {
  const novoStatus = { ...statusAtual };
  const totalPalavras = palavrasVerso.length;
  if (!texto || totalPalavras === 0) {
    return {
      novoStatus,
      novoPonteiro: ponteiroAtual,
      indiceEsperado: ponteiroAtual,
      acertos: Object.values(novoStatus).filter((s) => s === 'correta').length,
      avaliadas: Object.keys(novoStatus).length,
    };
  }

  const ouvidas = texto
    .trim()
    .split(/\s+/)
    .filter((w) => {
      const clean = w.trim().toLowerCase();
      return Boolean(clean) && clean !== '[unk]' && clean !== 'unk';
    });

  if (ouvidas.length === 0) {
    return {
      novoStatus,
      novoPonteiro: ponteiroAtual,
      indiceEsperado: ponteiroAtual,
      acertos: Object.values(novoStatus).filter((s) => s === 'correta').length,
      avaliadas: Object.keys(novoStatus).length,
    };
  }

  // Se o reconhecedor reenviou desde o começo do verso enquanto o ponteiro avançou, re-sincroniza no índice 0
  let cursor = ponteiroAtual;
  if (cursor > 0 && cursor < totalPalavras) {
    const casaInicio = saoPalavrasCompativeis(ouvidas[0], palavrasVerso[0]);
    const casaAtual = saoPalavrasCompativeis(ouvidas[0], palavrasVerso[cursor]);
    if (casaInicio && !casaAtual) {
      cursor = 0;
    }
  }

  for (let i = 0; i < ouvidas.length; i++) {
    if (cursor >= totalPalavras) break;

    const token = ouvidas[i];
    const alvo = palavrasVerso[cursor];

    // 1. Match direto na posição esperada
    if (saoPalavrasCompativeis(token, alvo)) {
      novoStatus[cursor] = 'correta';
      cursor += 1;
      continue;
    }

    // 2. Fusão 2 -> 1 (Vosk dividiu uma palavra longa/composta em duas, ex: "des contente")
    if (i + 1 < ouvidas.length) {
      const combinadoOuvido = `${normalizarTexto(token)}${normalizarTexto(ouvidas[i + 1])}`;
      if (calcularSimilaridadeFonetica(combinadoOuvido, alvo) >= 0.72) {
        novoStatus[cursor] = 'correta';
        cursor += 1;
        i += 1;
        continue;
      }
    }

    // 3. Fusão 1 -> 2 (falante aglutinou duas palavras curtas)
    if (cursor + 1 < totalPalavras) {
      const combinadoAlvo = `${normalizarTexto(alvo)}${normalizarTexto(palavrasVerso[cursor + 1])}`;
      if (calcularSimilaridadeFonetica(token, combinadoAlvo) >= 0.75) {
        novoStatus[cursor] = 'correta';
        novoStatus[cursor + 1] = 'correta';
        cursor += 2;
        continue;
      }
    }

    // 4. Lookahead (1 a 3 palavras à frente no verso)
    let matchedLookahead = -1;
    for (let k = 1; k <= 3 && cursor + k < totalPalavras; k++) {
      const simAhead = calcularSimilaridadeFonetica(token, palavrasVerso[cursor + k]);
      if (saoPalavrasCompativeis(token, palavrasVerso[cursor + k]) && (k === 1 || simAhead >= 0.72)) {
        matchedLookahead = cursor + k;
        break;
      }
    }

    if (matchedLookahead >= 0) {
      if (isFinal) {
        for (let skip = cursor; skip < matchedLookahead; skip++) {
          const cleanLen = normalizarTexto(palavrasVerso[skip]).length;
          if (cleanLen >= 3 && novoStatus[skip] !== 'correta') {
            novoStatus[skip] = 'errada';
          }
        }
      }
      novoStatus[matchedLookahead] = 'correta';
      cursor = matchedLookahead + 1;
      continue;
    }

    // 5. Nenhum match encontrado: em isFinal marca erro e avança o cursor
    if (isFinal) {
      if (novoStatus[cursor] !== 'correta') {
        novoStatus[cursor] = 'errada';
      }
      cursor += 1;
    }
  }

  const boundedCursor = Math.min(totalPalavras, Math.max(0, cursor));
  const novoPonteiro = isFinal ? Math.max(ponteiroAtual, boundedCursor) : ponteiroAtual;
  const acertos = Object.values(novoStatus).filter((s) => s === 'correta').length;
  const avaliadas = Object.keys(novoStatus).length;

  return {
    novoStatus,
    novoPonteiro,
    indiceEsperado: boundedCursor,
    acertos,
    avaliadas,
  };
}

/**
 * Normaliza e limpa a transcrição para o Copiloto Neural (pontuação inicial, caixa alta).
 */
export function normalizarTranscricaoCopiloto(texto) {
  if (!texto) return '';
  const limpo = texto.trim();
  if (!limpo) return '';
  return limpo.charAt(0).toUpperCase() + limpo.slice(1);
}
