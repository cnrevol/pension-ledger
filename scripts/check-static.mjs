import { readFileSync } from 'node:fs';

const checks = [
  ['dist/index.html', ['养老账本', '免责声明', '测算']],
  ['dist/method/index.html', ['计发月数', '数据版本', '计发基数']],
];

for (const [file, needles] of checks) {
  const html = readFileSync(file, 'utf8');
  for (const needle of needles) {
    if (!html.includes(needle)) throw new Error(`${file} missing ${needle}`);
  }
}
console.log('static checks passed');
