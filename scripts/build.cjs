const path = require('node:path');
process.chdir(path.resolve(__dirname, '..'));
import('vite').then(({build}) => build()).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
