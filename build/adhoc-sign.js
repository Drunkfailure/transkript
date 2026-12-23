const { execFileSync } = require('child_process');
const path = require('path');

// Apple Silicon refuses to launch apps without a valid signature, so unsigned builds get an ad-hoc one.
exports.default = async ctx => {
  if (ctx.electronPlatformName !== 'darwin') return;
  const appPath = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.app');
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
};
