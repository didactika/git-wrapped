// Resume `npm audit --json` leído por la entrada estándar: paquete, gravedad, causa y arreglo disponible.
let data = '';
process.stdin.on('data', (c) => (data += c));
process.stdin.on('end', () => {
  const a = JSON.parse(data);
  for (const [name, v] of Object.entries(a.vulnerabilities ?? {})) {
    const via = (v.via ?? []).map((x) => (typeof x === 'string' ? x : x.title)).join(' | ').slice(0, 150);
    const fix = v.fixAvailable === true ? 'sí' : v.fixAvailable ? `${v.fixAvailable.name}@${v.fixAvailable.version}${v.fixAvailable.isSemVerMajor ? ' (mayor)' : ''}` : 'no';
    console.log(`${name} [${v.severity}] directo=${v.isDirect} arreglo=${fix} :: ${via}`);
  }
  console.log('total', JSON.stringify(a.metadata?.vulnerabilities ?? {}));
});