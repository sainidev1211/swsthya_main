// Copy only pinned, locally installed OCR runtime assets. No network or medical
// input is processed by this script. Vite serves these static files itself.
import {copyFile, mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root = new URL('../', import.meta.url);
const directory = new URL('public/ocr/',root);
await mkdir(directory,{recursive:true});
for(const [source,destination] of [
  ['node_modules/tesseract.js/dist/worker.min.js','worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js','tesseract-core-lstm.wasm.js'],
  ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz','eng.traineddata.gz'],
  ['node_modules/tesseract.js-core/LICENSE','LICENSE-core.txt'],
  ['node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt','LICENSE-worker.txt']
]) await copyFile(fileURLToPath(new URL(source,root)),fileURLToPath(new URL(destination,directory)));
