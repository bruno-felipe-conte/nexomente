/**
 * afterPack-fuses.js — Hardening de binário Desktop via @electron/fuses (E18 / SEC-12).
 *
 * Executado automaticamente pelo electron-builder após empacotar a aplicação:
 * - RunAsNode: false (impede abuso do executável via ELECTRON_RUN_AS_NODE=1)
 * - EnableNodeCliInspectArguments: false (bloqueia --inspect / --inspect-brk em produção)
 * - OnlyLoadAppFromAsar: true (impede substituição silenciosa do código fora de app.asar)
 * - EnableCookieEncryption: true (cifra cookies da sessão Chromium no sistema operacional)
 */
import path from 'path';
import { flipFuses, FuseVersion, FuseV1Options } from '@electron/fuses';

export function buildFuseConfig() {
  return {
    version: FuseVersion.V1,
    [FuseV1Options.RunAsNode]: false,
    [FuseV1Options.EnableNodeCliInspectArguments]: false,
    [FuseV1Options.OnlyLoadAppFromAsar]: true,
    [FuseV1Options.EnableCookieEncryption]: true,
  };
}

export default async function afterPack(context) {
  const { electronPlatformName, appOutDir, packager } = context;
  const appName = packager?.appInfo?.productFilename || 'NexoMente';

  let electronBinaryPath;
  if (electronPlatformName === 'darwin') {
    electronBinaryPath = path.join(appOutDir, `${appName}.app`);
  } else if (electronPlatformName === 'win32') {
    electronBinaryPath = path.join(appOutDir, `${appName}.exe`);
  } else {
    electronBinaryPath = path.join(appOutDir, appName.toLowerCase());
  }

  await flipFuses(electronBinaryPath, buildFuseConfig());
}
