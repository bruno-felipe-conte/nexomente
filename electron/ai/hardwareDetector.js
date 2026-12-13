import { electronLog } from '../logger.js';
import os from 'os';
import { execFile, execFileSync } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

/**
 * Detecta especificações de hardware para otimizar o KV Cache da IA.
 * Usa execFile/execFileSync (shell: false) com argumentos fixos para eliminar spawn via shell (E18 / SEC-13).
 * No Windows, executa de forma assíncrona com nvidia-smi prioritário e powershell.exe (15s) sem bloquear o Main (E21).
 */
export async function detectHardware() {
  const hardware = {
    ramGB: Math.round(os.totalmem() / 1024 / 1024 / 1024),
    cpuCores: os.cpus().length,
    cpuModel: os.cpus()[0]?.model || 'Unknown',
    hasGPU: false,
    vramMB: 0,
    gpuName: 'None',
    platform: process.platform,
  };

  try {
    if (process.platform === 'win32') {
      let detectedViaNvidia = false;
      try {
        const { stdout } = await execFileAsync(
          'nvidia-smi',
          ['--query-gpu=name,memory.total', '--format=csv,noheader'],
          { encoding: 'utf8', timeout: 3000, shell: false, windowsHide: true }
        );
        const parts = String(stdout || '').trim().split(',');
        if (parts[0]?.trim()) {
          hardware.hasGPU = true;
          hardware.gpuName = parts[0].trim();
          hardware.vramMB = parseInt(parts[1], 10) || 0;
          detectedViaNvidia = true;
        }
      } catch {
        // Sem nvidia-smi no PATH; tenta PowerShell de forma assíncrona
      }

      if (!detectedViaNvidia) {
        try {
          const psScript = "Get-CimInstance Win32_VideoController | ForEach-Object { '{0},{1}' -f $_.Name, $_.AdapterRAM }";
          const { stdout } = await execFileAsync(
            'powershell.exe',
            ['-NoProfile', '-NonInteractive', '-Command', psScript],
            { encoding: 'utf8', timeout: 15000, shell: false, windowsHide: true }
          );
          const lines = String(stdout || '').trim().split('\n').filter(l => l.includes(','));
          if (lines.length > 0) {
            const parts = lines[0].split(',');
            hardware.hasGPU = true;
            hardware.gpuName = parts[0]?.trim() || 'Unknown GPU';
            const rawVram = parseInt(parts[1], 10) || 0;
            hardware.vramMB = Math.abs(Math.floor(rawVram / 1024 / 1024));
          }
        } catch (err) {
          electronLog.info('[HardwareDetector] Detecção de GPU no Windows indisponível (usando perfil CPU/RAM):', err.message);
        }
      }
    } else if (process.platform === 'darwin') {
      const output = execFileSync(
        'system_profiler',
        ['SPDisplaysDataType'],
        { encoding: 'utf8', timeout: 3000, shell: false }
      );
      if (output.includes('Metal')) {
        hardware.hasGPU = true;
        hardware.gpuName = 'Apple Metal GPU';
        hardware.vramMB = Math.floor((hardware.ramGB * 1024) * 0.5);
      }
    } else if (process.platform === 'linux') {
      try {
        const output = execFileSync(
          'nvidia-smi',
          ['--query-gpu=name,memory.total', '--format=csv,noheader'],
          { encoding: 'utf8', timeout: 3000, shell: false }
        );
        const parts = output.trim().split(',');
        hardware.hasGPU = true;
        hardware.gpuName = parts[0]?.trim();
        hardware.vramMB = parseInt(parts[1], 10) || 0;
      } catch {
        // Sem NVIDIA
      }
    }
  } catch (err) {
    electronLog.warn('[HardwareDetector] General GPU detection failed:', err.message);
  }

  hardware.tier = classifyHardware(hardware);
  return hardware;
}

function classifyHardware(hw) {
  if (hw.ramGB >= 32 && hw.hasGPU && hw.vramMB >= 6000) return 'HIGH';
  if (hw.ramGB >= 16 || (hw.hasGPU && hw.vramMB >= 4000)) return 'MEDIUM';
  if (hw.ramGB >= 8) return 'LOW';
  return 'MINIMAL';
}
