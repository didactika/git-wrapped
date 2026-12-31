// Summarises `npm audit --json` read from standard input: package, severity, cause and available fix.
let data = '';
process.stdin.on('data', (c) => (data += c));
process.stdin.on('end', () => {
  const a = JSON.parse(data);
  for (const [name, v] of Object.entries(a.vulnerabilities ?? {})) {
    const via = (v.via ?? [])
      .map((x) => (typeof x === 'string' ? x : x.title))
      .join(' | ')
      .slice(0, 150);
    const fix =
      v.fixAvailable === true
        ? 'yes'
        : v.fixAvailable
          ? `${v.fixAvailable.name}@${v.fixAvailable.version}${v.fixAvailable.isSemVerMajor ? ' (major)' : ''}`
          : 'no';
    console.log(`${name} [${v.severity}] direct=${v.isDirect} fix=${fix} :: ${via}`);
  }
  console.log('total', JSON.stringify(a.metadata?.vulnerabilities ?? {}));
});
